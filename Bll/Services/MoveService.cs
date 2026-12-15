using Core.Dtos;
using Core.Entities;
using Core.Exceptions;
using Core.Interfaces;

namespace Bll.Services;

/// <inheritdoc cref="IMoveService"/>
public class MoveService(IMoveRepository repository) : IMoveService
{
    internal static MoveDto ToDto(Move m) => new(m.Id, m.Name, Json.ToElement(m.Steps));

    public async Task<IReadOnlyList<MoveDto>> GetAllAsync(CancellationToken ct = default) =>
        [.. (await repository.GetAllAsync(ct)).Select(ToDto)];

    public async Task<MoveDto?> GetAsync(string id, CancellationToken ct = default) =>
        await repository.GetAsync(id, ct) is { } m ? ToDto(m) : null;

    public async Task<MoveDto> CreateAsync(SaveMoveDto dto, CancellationToken ct = default)
    {
        var id = Ids.Resolve(dto.Id);
        if (await repository.ExistsAsync(id, ct)) throw new ConflictException("move", id);

        var entity = new Move
        {
            Id = id,
            Name = dto.Name,
            Steps = Json.ToText(dto.Steps, "[]"),
        };
        await repository.AddAsync(entity, ct);
        return ToDto(entity);
    }

    public async Task<MoveDto> UpdateAsync(string id, SaveMoveDto dto, CancellationToken ct = default)
    {
        var entity = await repository.GetAsync(id, ct) ?? throw new NotFoundException("move", id);

        // Nothing of a built-in move is editable: unlike a position it carries no description,
        // so there is no text anyone would need to tune.
        Builtins.RefuseUpdate("move", id);

        entity.Name = dto.Name;
        entity.Steps = Json.ToText(dto.Steps, "[]");
        await repository.UpdateAsync(entity, ct);
        return ToDto(entity);
    }

    public async Task DeleteAsync(string id, CancellationToken ct = default)
    {
        Builtins.RefuseDelete("move", id);
        if (!await repository.DeleteAsync(id, ct)) throw new NotFoundException("move", id);
    }
}
