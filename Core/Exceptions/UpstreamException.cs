namespace Core.Exceptions;

/// <summary>
/// A service outside the solution failed — raised by <c>Integration</c>, turned into a status code
/// by the API's exception handler like the other domain exceptions, never caught per action.
///
/// <see cref="Status"/> is what the caller should be told, not what came back: the upstream answer
/// is already translated when the exception is built, because the tier that made the call is the
/// only one that knows what a given status meant there. The message is the whole sentence the SPA
/// shows, so it is written for a reader, not for a log.
/// </summary>
public class UpstreamException(string service, int status, string detail, Exception? inner = null)
    : Exception(detail, inner)
{
    /// <summary>Unreachable, or too slow to answer.</summary>
    public const int Unreachable = 504;

    /// <summary>Reachable, but the answer was a failure or could not be used.</summary>
    public const int Failed = 502;

    /// <summary>Reachable, and asking again later is the right thing to do.</summary>
    public const int RateLimited = 429;

    /// <summary>What failed, for the log and the problem document's title.</summary>
    public string Service { get; } = service;

    /// <summary>The status the API answers with: one of the constants above.</summary>
    public int Status { get; } = status;
}
