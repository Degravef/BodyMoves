using Core.Dtos;

namespace Core.Interfaces;

/// <summary>
/// The decomposition route of the Python app of <c>Ai/</c>, seen from the backend. Implemented in
/// <c>Integration</c>, which is the only tier that knows it is reached over HTTP.
///
/// Failures leave as <see cref="Exceptions.UpstreamException"/>; an implementation never answers
/// with an empty decomposition to mean "it did not work".
/// </summary>
public interface IDecomposeClient
{
    Task<DecompositionDto> DecomposeAsync(string description, string? language, CancellationToken ct = default);
}
