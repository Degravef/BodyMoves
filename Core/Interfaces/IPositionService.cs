using Core.Dtos;

namespace Core.Interfaces;

/// <summary>Business logic for saved body-part positions. Implemented in <c>Bll</c>.</summary>
public interface IPositionService
{
    Task<IReadOnlyList<PositionDto>> GetAllAsync(string? part = null, CancellationToken ct = default);
    Task<PositionDto?> GetAsync(string id, CancellationToken ct = default);
    Task<PositionDto> CreateAsync(SavePositionDto dto, CancellationToken ct = default);
    Task<PositionDto> UpdateAsync(string id, SavePositionDto dto, CancellationToken ct = default);
    Task DeleteAsync(string id, CancellationToken ct = default);
}
