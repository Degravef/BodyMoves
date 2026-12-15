using Core.Dtos;
using Core.Entities;
using Core.Exceptions;
using Core.Interfaces;

namespace Bll.Services;

/// <inheritdoc cref="IPoseService"/>
public class PoseService(IPoseRepository repository) : IPoseService
{
    private const string Origin = """{"x":0,"z":0,"lift":0}""";

    internal static PoseDto ToDto(Pose p) =>
        new(p.Id, p.Name, Json.ToElement(p.Joints), Json.ToElement(p.Root));

    public async Task<IReadOnlyList<PoseDto>> GetAllAsync(CancellationToken ct = default) =>
        [.. (await repository.GetAllAsync(ct)).Select(ToDto)];

    public async Task<PoseDto?> GetAsync(string id, CancellationToken ct = default) =>
        await repository.GetAsync(id, ct) is { } p ? ToDto(p) : null;

    public async Task<PoseDto> CreateAsync(SavePoseDto dto, CancellationToken ct = default)
    {
        var id = Ids.Resolve(dto.Id);
        if (await repository.ExistsAsync(id, ct)) throw new ConflictException("pose", id);

        var entity = new Pose
        {
            Id = id,
            Name = dto.Name,
            Joints = Json.ToText(dto.Joints, "{}"),
            Root = Json.ToText(dto.Root, Origin),
        };
        await repository.AddAsync(entity, ct);
        return ToDto(entity);
    }

    public async Task<PoseDto> UpdateAsync(string id, SavePoseDto dto, CancellationToken ct = default)
    {
        var entity = await repository.GetAsync(id, ct) ?? throw new NotFoundException("pose", id);

        // Nothing of a built-in pose is editable: unlike a position it carries no description,
        // so there is no text anyone would need to tune.
        Builtins.RefuseUpdate("pose", id);

        entity.Name = dto.Name;
        entity.Joints = Json.ToText(dto.Joints, "{}");
        entity.Root = Json.ToText(dto.Root, Origin);
        await repository.UpdateAsync(entity, ct);
        return ToDto(entity);
    }

    public async Task DeleteAsync(string id, CancellationToken ct = default)
    {
        Builtins.RefuseDelete("pose", id);
        if (!await repository.DeleteAsync(id, ct)) throw new NotFoundException("pose", id);
    }
}
