using System.Net.Http.Json;
using System.Text.Json;
using Core.Dtos;
using Core.Exceptions;
using Core.Interfaces;

namespace Integration.Ai;

/// <summary>
/// <c>POST /v0/decompose</c> on the Python app of <c>Ai/</c>, behind <see cref="IDecomposeClient"/>.
///
/// The base address and the timeout are not here: they come from the typed client registered in
/// <c>Api/Program.cs</c>, so where the app runs stays a configuration question. What is here is the
/// wire — the request body, the answer, and every way the call can fail turned into one
/// <see cref="UpstreamException"/> carrying the status the SPA should see.
/// </summary>
public class DecomposeClient(HttpClient http) : IDecomposeClient
{
    /// <summary>Relative on purpose: the host is the client's <c>BaseAddress</c>.</summary>
    private const string Route = "v0/decompose";

    /// <summary>What a failure is called in the problem document and the log.</summary>
    private const string Service = "Pose decomposition";

    /// <summary>
    /// camelCase out, case-insensitive in — the Python side's field names are single lowercase
    /// words, so the web defaults line both ends up without a single attribute on a Core DTO.
    /// </summary>
    private static readonly JsonSerializerOptions Wire = new(JsonSerializerDefaults.Web);

    public async Task<DecompositionDto> DecomposeAsync(
        string description,
        string? language,
        CancellationToken ct = default)
    {
        using var response = await PostAsync(new RequestBody(description, language), ct);

        if (!response.IsSuccessStatusCode)
            throw new UpstreamException(Service, StatusFor(response), await SentenceFor(response, ct));

        var decomposition = await ReadAsync(response, ct);
        return decomposition
               ?? throw new UpstreamException(
                   Service,
                   UpstreamException.Failed,
                   "The pose service answered nothing usable.");
    }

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
                "The pose service is unreachable.",
                e);
        }
    }

    private static async Task<DecompositionDto?> ReadAsync(HttpResponseMessage response, CancellationToken ct)
    {
        try
        {
            return await response.Content.ReadFromJsonAsync<DecompositionDto>(Wire, ct);
        }
        catch (JsonException e)
        {
            throw new UpstreamException(
                Service,
                UpstreamException.Failed,
                "The pose service answered in a shape this API cannot read.",
                e);
        }
    }

    /// <summary>
    /// The route already translates the model's failures (429 rate limited, 502 refused or
    /// unusable, 504 unreachable); the two that mean the same thing here travel on, and everything
    /// else — a 422 from a body this API should have rejected first, a 404 from a bad base address
    /// — is a failure of the call, not of the description.
    /// </summary>
    private static int StatusFor(HttpResponseMessage response) => (int)response.StatusCode switch
    {
        UpstreamException.RateLimited => UpstreamException.RateLimited,
        UpstreamException.Unreachable => UpstreamException.Unreachable,
        _ => UpstreamException.Failed,
    };

    /// <summary>One sentence for the status line of the form, whatever the body held.</summary>
    private static async Task<string> SentenceFor(HttpResponseMessage response, CancellationToken ct) =>
        (int)response.StatusCode switch
        {
            UpstreamException.RateLimited => "The pose service is busy; try again in a moment.",
            UpstreamException.Unreachable => "The pose service took too long to answer.",
            _ => $"The pose service failed ({(int)response.StatusCode}).{await DetailAsync(response, ct)}",
        };

    /// <summary>
    /// FastAPI answers a failure with <c>{ "detail": … }</c>, a sentence for an <c>HTTPException</c>
    /// and a list for a binding error. Only the sentence is worth repeating; the rest is noise, and
    /// a body that is not JSON at all is no reason to fail twice.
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

    /// <summary>The body of <c>POST /v0/decompose</c> — <c>DecomposeRequest</c> on the other side.</summary>
    private sealed record RequestBody(string Description, string? Language);
}
