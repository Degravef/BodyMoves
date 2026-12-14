using Core.Dtos;

namespace Core.Interfaces;

/// <summary>Business logic for whole-body poses.</summary>
public interface IPoseService
{
    Task<IReadOnlyList<PoseDto>> GetAllAsync(CancellationToken ct = default);
    Task<PoseDto?> GetAsync(string id, CancellationToken ct = default);
    Task<PoseDto> CreateAsync(SavePoseDto dto, CancellationToken ct = default);
    Task<PoseDto> UpdateAsync(string id, SavePoseDto dto, CancellationToken ct = default);
    Task DeleteAsync(string id, CancellationToken ct = default);
}
