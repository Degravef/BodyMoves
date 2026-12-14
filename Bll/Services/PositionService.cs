using Core.Dtos;
using Core.Entities;
using Core.Exceptions;
using Core.Interfaces;

namespace Bll.Services;

/// <inheritdoc cref="IPositionService"/>
public class PositionService(IPositionRepository repository) : IPositionService
{
    internal static PositionDto ToDto(Position p) =>
        new(p.Id, p.Part, p.Description, Json.ToElement(p.Joints));

    public async Task<IReadOnlyList<PositionDto>> GetAllAsync(string? part = null, CancellationToken ct = default) =>
        [.. (await repository.GetAllAsync(part, ct)).Select(ToDto)];

    public async Task<PositionDto?> GetAsync(string id, CancellationToken ct = default) =>
        await repository.GetAsync(id, ct) is { } p ? ToDto(p) : null;

    public async Task<PositionDto> CreateAsync(SavePositionDto dto, CancellationToken ct = default)
    {
        var id = Ids.Resolve(dto.Id);
        if (await repository.ExistsAsync(id, ct)) throw new ConflictException("position", id);

        var entity = new Position
        {
            Id = id,
            Part = dto.Part,
            Description = dto.Description,
            Joints = Json.ToText(dto.Joints, "{}"),
        };
        await repository.AddAsync(entity, ct);
        return ToDto(entity);
    }

    public async Task<PositionDto> UpdateAsync(string id, SavePositionDto dto, CancellationToken ct = default)
    {
        var entity = await repository.GetAsync(id, ct) ?? throw new NotFoundException("position", id);

        entity.Part = dto.Part;
        entity.Description = dto.Description;
        entity.Joints = Json.ToText(dto.Joints, "{}");
        await repository.UpdateAsync(entity, ct);
        return ToDto(entity);
    }

    public async Task DeleteAsync(string id, CancellationToken ct = default)
    {
        if (!await repository.DeleteAsync(id, ct)) throw new NotFoundException("position", id);
    }
}
