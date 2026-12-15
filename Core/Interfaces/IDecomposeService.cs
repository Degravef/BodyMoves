using Core.Dtos;

namespace Core.Interfaces;

/// <summary>
/// Splitting what the user typed into per-part descriptions and whole-body constraints — the first
/// step of pose generation. Implemented in <c>Bll</c>.
/// </summary>
public interface IDecomposeService
{
    Task<DecompositionDto> DecomposeAsync(DecomposeDescriptionDto dto, CancellationToken ct = default);
}
