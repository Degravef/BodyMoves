using Core.Dtos;

namespace Core.Interfaces;

/// <summary>
/// The decomposition, seen from the backend. Implemented in <c>Ai</c>, which is the only project
/// that knows a model is called at all — the prompt, the schema and the SDK stay there.
///
/// Failures leave as <see cref="Exceptions.UpstreamException"/>; an implementation never answers
/// with an empty decomposition to mean "it did not work".
/// </summary>
public interface IDecomposeClient
{
    Task<DecompositionDto> DecomposeAsync(string description, string? language, CancellationToken ct = default);
}
