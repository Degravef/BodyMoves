using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Core.Constants;
using Core.Exceptions;
using Core.Interfaces;

namespace Ai.Voyage;

/// <summary>
/// <c>POST https://ai.mongodb.com/v1/embeddings</c>, behind <see cref="IEmbeddingClient"/> — the
/// Atlas Embedding API, which is where Voyage's models answer since MongoDB took them over. The
/// class keeps the name of the models it asks for, not of the host that serves them.
///
/// The base address, the timeout and the <c>Authorization</c> header come from the typed client
/// registered in <c>Api/Program.cs</c> — the key never appears in this project, the same way the
/// decomposition's model name does not. What is here is the wire: the body, the answer, and every
/// way the call can fail turned into one <see cref="UpstreamException"/>.
///
/// Two things this client refuses to let through quietly, because both would read downstream as
/// "the library holds nothing like this" and send the generator off to re-create a position that
/// already exists: an answer with fewer vectors than there were texts, and a vector of the wrong
/// width for the <c>embedding</c> column.
/// </summary>
public class VoyageClient(HttpClient http, string model) : IEmbeddingClient
{
    /// <summary>Relative on purpose: the host is the client's <c>BaseAddress</c>.</summary>
    private const string Route = "v1/embeddings";

    /// <summary>What a failure is called in the problem document and the log.</summary>
    private const string Service = "Embedding";

    /// <summary>
    /// How many texts go in one request. The documented ceiling is 1000, but a request also has a
    /// token budget, and a backfill is the only caller that ever approaches either — so the batch
    /// is kept small enough that the budget is never the thing that fails.
    /// </summary>
    private const int BatchSize = 128;

    /// <summary>
    /// Voyage's field names are snake_case and its answer's are too, so the names are spelled out
    /// on the records below and the serializer is left at its defaults.
    /// </summary>
    private static readonly JsonSerializerOptions Wire = new(JsonSerializerDefaults.General);

    public async Task<IReadOnlyList<float[]>> EmbedAsync(
        IReadOnlyList<string> texts,
        EmbeddingKind kind,
        CancellationToken ct = default)
    {
        if (texts.Count is 0) return [];

        var embeddings = new List<float[]>(texts.Count);
        for (var offset = 0; offset < texts.Count; offset += BatchSize)
        {
            var batch = texts.Skip(offset).Take(BatchSize).ToArray();
            embeddings.AddRange(await EmbedBatchAsync(batch, kind, ct));
        }

        return embeddings;
    }

    private async Task<float[][]> EmbedBatchAsync(string[] batch, EmbeddingKind kind, CancellationToken ct)
    {
        var body = new RequestBody(batch, model, InputTypeFor(kind), Embeddings.Dimensions);
        using var response = await PostAsync(body, ct);

        if (!response.IsSuccessStatusCode)
            throw new UpstreamException(Service, StatusFor(response), await SentenceFor(response, ct));

        var answer = await ReadAsync(response, ct);

        if (answer?.Data is not { } data || data.Count != batch.Length)
            throw new UpstreamException(
                Service,
                UpstreamException.Failed,
                $"The embedding service answered {answer?.Data?.Count ?? 0} vectors for {batch.Length} texts.");

        // The documented order is the order asked, but index is on the wire precisely so that it
        // does not have to be trusted — and a silently shuffled batch would pair every description
        // with another one's vector.
        var inOrder = new float[batch.Length][];
        foreach (var item in data)
        {
            if (item.Index < 0 || item.Index >= batch.Length || inOrder[item.Index] is not null)
                throw new UpstreamException(
                    Service,
                    UpstreamException.Failed,
                    "The embedding service answered vectors this API cannot line up with its texts.");

            if (item.Embedding.Length != Embeddings.Dimensions)
                throw new UpstreamException(
                    Service,
                    UpstreamException.Failed,
                    $"The embedding service answered {item.Embedding.Length} dimensions "
                    + $"where {Embeddings.Dimensions} are stored; '{model}' is the wrong model.");

            inOrder[item.Index] = item.Embedding;
        }

        return inOrder;
    }

    /// <summary>
    /// Voyage prepends a different instruction to each kind, and the asymmetry is the point: a
    /// saved position's description and a part description coming out of a decomposition are not
    /// the same register, so they are embedded as what they are.
    /// </summary>
    private static string InputTypeFor(EmbeddingKind kind) => kind switch
    {
        EmbeddingKind.Query => "query",
        _ => "document",
    };

    private async Task<HttpResponseMessage> PostAsync(RequestBody body, CancellationToken ct)
    {
        try
        {
            return await http.PostAsJsonAsync(Route, body, Wire, ct);
        }
        // A timeout surfaces as a cancelled task; only the caller's own cancellation is not ours.
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            throw new UpstreamException(
                Service,
                UpstreamException.Unreachable,
                "The embedding service is unreachable.",
                e);
        }
    }

    private static async Task<ResponseBody?> ReadAsync(HttpResponseMessage response, CancellationToken ct)
    {
        try
        {
            return await response.Content.ReadFromJsonAsync<ResponseBody>(Wire, ct);
        }
        catch (JsonException e)
        {
            throw new UpstreamException(
                Service,
                UpstreamException.Failed,
                "The embedding service answered in a shape this API cannot read.",
                e);
        }
    }

    /// <summary>
    /// 429 is the one worth asking again after. Everything else — 401 from a missing or wrong key,
    /// 400 from a body this API built, a 500 — is a failure of the call, and nothing the user can
    /// act on by rewording a description.
    /// </summary>
    private static int StatusFor(HttpResponseMessage response) => (int)response.StatusCode switch
    {
        UpstreamException.RateLimited => UpstreamException.RateLimited,
        UpstreamException.Unreachable => UpstreamException.Unreachable,
        _ => UpstreamException.Failed,
    };

    /// <summary>One sentence for the status line of the form, whatever the body held.</summary>
    private async Task<string> SentenceFor(HttpResponseMessage response, CancellationToken ct) =>
        (int)response.StatusCode switch
        {
            UpstreamException.RateLimited => "The embedding service is busy; try again in a moment.",
            UpstreamException.Unreachable => "The embedding service took too long to answer.",
            // Told apart on purpose. Both are a 401 from Voyage, but one of them is answered by
            // configuring a key and the other by checking the one that is there — and a reader
            // who has never set it is told to go looking for a refusal that never happened.
            401 or 403 => http.DefaultRequestHeaders.Authorization is null
                ? "The embedding service has no API key configured (Voyage:ApiKey)."
                : "The embedding service refused this API's key.",
            _ => $"The embedding service failed ({(int)response.StatusCode}).{await DetailAsync(response, ct)}",
        };

    /// <summary>
    /// Voyage answers a failure with <c>{ "detail": … }</c>. A body that is not JSON at all is no
    /// reason to fail twice.
    /// </summary>
    private static async Task<string> DetailAsync(HttpResponseMessage response, CancellationToken ct)
    {
        try
        {
            using var body = await response.Content.ReadFromJsonAsync<JsonDocument>(Wire, ct);
            return body?.RootElement.TryGetProperty("detail", out var detail) is true
                   && detail.ValueKind is JsonValueKind.String
                ? $" {detail.GetString()}"
                : string.Empty;
        }
        catch (Exception e) when (e is JsonException or HttpRequestException or TaskCanceledException)
        {
            return string.Empty;
        }
    }

    /// <summary>The body of <c>POST /v1/embeddings</c>.</summary>
    private sealed record RequestBody(
        [property: JsonPropertyName("input")] IReadOnlyList<string> Input,
        [property: JsonPropertyName("model")] string Model,
        [property: JsonPropertyName("input_type")] string InputType,
        [property: JsonPropertyName("output_dimension")] int OutputDimension);

    /// <summary>What comes back. <c>usage</c> is read past: nothing here bills anyone.</summary>
    private sealed record ResponseBody(
        [property: JsonPropertyName("data")] IReadOnlyList<ResponseItem>? Data);

    private sealed record ResponseItem(
        [property: JsonPropertyName("embedding")] float[] Embedding,
        [property: JsonPropertyName("index")] int Index);
}
