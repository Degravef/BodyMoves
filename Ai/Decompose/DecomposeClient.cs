using System.Text.Json;
using Anthropic;
using Anthropic.Exceptions;
using Anthropic.Models.Messages;
using Core.Dtos;
using Core.Exceptions;
using Core.Interfaces;
using Core.Options;

namespace Ai.Decompose;

/// <summary>
/// The first step of pose generation: one model call, behind <see cref="IDecomposeClient"/>.
///
/// What used to be a FastAPI app on port 5300 is this class. The split it performed is unchanged —
/// the prompt is the same, the shape it answers in is the same — but there is no hop left: the
/// API process holds the Anthropic client and the credential, and <c>Bll</c> still only sees a
/// <c>Core</c> interface and a <c>Core</c> DTO.
///
/// The model name, the token cap and the timeout are not here: they come from
/// <see cref="DecomposeOptions"/>, bound in <c>Api/Program.cs</c>, so which model answers stays a
/// configuration question. What is here is the call — the prompt, the constrained answer, and
/// every way it can fail turned into one <see cref="UpstreamException"/> carrying the status the
/// SPA should see.
/// </summary>
public class DecomposeClient(AnthropicClient claude, DecomposeOptions options) : IDecomposeClient
{
    /// <summary>What a failure is called in the problem document and the log.</summary>
    private const string Service = "Pose decomposition";

    /// <summary>
    /// camelCase in, case-insensitive out — the schema's field names are single lowercase words,
    /// so the web defaults line the answer up with <see cref="DecompositionDto"/> without a single
    /// attribute on a <c>Core</c> DTO.
    /// </summary>
    private static readonly JsonSerializerOptions Wire = new(JsonSerializerDefaults.Web);

    public async Task<DecompositionDto> DecomposeAsync(
        string description,
        string? language,
        CancellationToken ct = default)
    {
        var message = await CreateAsync(description, language, ct);
        var json = AnswerOf(message);

        return Read(json)
               ?? throw new UpstreamException(
                   Service,
                   UpstreamException.Failed,
                   "The pose service answered nothing usable.");
    }

    private async Task<Message> CreateAsync(string description, string? language, CancellationToken ct)
    {
        try
        {
            return await claude.Messages.Create(
                new MessageCreateParams
                {
                    Model = options.Model,
                    MaxTokens = options.MaxTokens,
                    System = DecomposePrompt.System,
                    Messages =
                    [
                        new UserMessageParam
                        {
                            Content = DecomposePrompt.UserTurn(description, language),
                        },
                    ],
                    // The shape is constrained, never parsed out of prose: the model answers in
                    // the schema or the call fails.
                    OutputConfig = new OutputConfig
                    {
                        Format = new JsonOutputFormat { Schema = DecomposePrompt.Schema },
                    },
                },
                cancellationToken: ct);
        }
        catch (AnthropicRateLimitException e)
        {
            throw new UpstreamException(
                Service,
                UpstreamException.RateLimited,
                "The pose service is busy; try again in a moment.",
                e);
        }
        // Named on purpose. A 401 here is almost always a missing or stale key, and "the pose
        // service failed" sends the reader looking at the description they typed instead of at the
        // one setting that is wrong. Both spellings are given because which one applies depends on
        // how the API was started (see Ai/AGENTS.md).
        catch (Exception e) when (e is AnthropicUnauthorizedException or AnthropicForbiddenException)
        {
            throw new UpstreamException(
                Service,
                UpstreamException.Failed,
                "The pose service refused this API's credentials (Ai:ApiKey, or ANTHROPIC_API_KEY in the environment).",
                e);
        }
        // A timeout surfaces as a cancellation, so the whole family is caught rather than the one
        // class the SDK happens to throw today; only the caller's own cancellation is not ours.
        catch (Exception e) when (e is AnthropicIOException or OperationCanceledException or TimeoutException
                                  && !ct.IsCancellationRequested)
        {
            throw new UpstreamException(
                Service,
                UpstreamException.Unreachable,
                "The pose service is unreachable.",
                e);
        }
        catch (AnthropicApiException e)
        {
            throw new UpstreamException(
                Service,
                UpstreamException.Failed,
                "The pose service failed to answer.",
                e);
        }
    }

    /// <summary>
    /// The JSON the model answered, read out of the message's one text block.
    ///
    /// Everything here is inside the <c>try</c> on purpose: reading a <see cref="Message"/> is
    /// where the SDK validates it, lazily and property by property, so a malformed answer throws
    /// on the property access and not on the call that fetched it. And it throws an
    /// <c>AnthropicInvalidDataException</c>, which sits under <c>AnthropicException</c> rather
    /// than under <c>AnthropicApiException</c> — uncaught it would sail past
    /// <c>DomainExceptionHandler</c> and reach the SPA as a bare 500 with no sentence in it.
    /// </summary>
    private static string AnswerOf(Message message)
    {
        try
        {
            // Asked before the text is read, not after it fails to parse: a call that ran out of
            // tokens comes back as half an object, and "this API cannot read that shape" would
            // send the reader looking for a bug instead of at a description they can shorten.
            var unusable = UnusableBecause(message.StopReason);
            if (unusable is not null)
                throw new UpstreamException(Service, UpstreamException.Failed, unusable);

            var text = string.Concat(message.Content
                                            .Select(block => block.Value)
                                            .OfType<TextBlock>()
                                            .Select(block => block.Text));

            return string.IsNullOrWhiteSpace(text)
                ? throw new UpstreamException(
                    Service,
                    UpstreamException.Failed,
                    "The pose service answered nothing usable.")
                : text;
        }
        catch (AnthropicException e)
        {
            throw new UpstreamException(
                Service,
                UpstreamException.Failed,
                "The pose service answered in a shape this API cannot read.",
                e);
        }
    }

    private static DecompositionDto? Read(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<DecompositionDto>(json, Wire);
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
    /// Why this answer cannot be used, as one sentence for the status line of the form — or
    /// <c>null</c> when the call ended normally and the text is worth reading.
    ///
    /// The two are told apart because they are answered differently: a description long enough to
    /// exhaust the token cap is something the person typing can shorten, a refusal is not.
    /// </summary>
    private static string? UnusableBecause(StopReason? stopReason) => stopReason switch
    {
        StopReason.MaxTokens => "The description is too long to be split in one go; shorten it.",
        StopReason.Refusal => "The pose service declined to answer this description.",
        _ => null,
    };
}
