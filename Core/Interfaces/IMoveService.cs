using Core.Dtos;

namespace Core.Interfaces;

/// <summary>Business logic for moves.</summary>
public interface IMoveService
{
    Task<IReadOnlyList<MoveDto>> GetAllAsync(CancellationToken ct = default);
    Task<MoveDto?> GetAsync(string id, CancellationToken ct = default);
    Task<MoveDto> CreateAsync(SaveMoveDto dto, CancellationToken ct = default);
    Task<MoveDto> UpdateAsync(string id, SaveMoveDto dto, CancellationToken ct = default);
    Task DeleteAsync(string id, CancellationToken ct = default);
}
