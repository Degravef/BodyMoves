using Core.Constants;
using Core.Dtos;
using Core.Entities;
using Core.Exceptions;
using Core.Interfaces;

namespace Bll.Services;

/// <inheritdoc cref="IPositionService"/>
///
/// <remarks>
/// A write embeds the position, and fails if it cannot. That is deliberate: a position saved
/// without an embedding is invisible to the matching step, and invisible reads there as "nothing
/// like this exists" — so the next generation would pay a model call to re-create it. Losing the
/// save is the cheaper failure, and the only one the user can see.
/// </remarks>
public class PositionService(IPositionRepository repository, IEmbeddingClient embeddings) : IPositionService
{
    internal static PositionDto ToDto(Position p) =>
        new(p.Id, p.Part, p.Name, p.Description, Json.ToElement(p.Joints));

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
            Name = dto.Name,
            Description = dto.Description,
            Joints = Json.ToText(dto.Joints, "{}"),
            Embedding = await EmbedAsync(EmbeddingText.For(dto.Name, dto.Description), ct),
        };
        await repository.AddAsync(entity, ct);
        return ToDto(entity);
    }

    public async Task<PositionDto> UpdateAsync(string id, SavePositionDto dto, CancellationToken ct = default)
    {
        var entity = await repository.GetAsync(id, ct) ?? throw new NotFoundException("position", id);

        // A built-in may have its description edited and nothing else — see Bll/Builtins.cs.
        Builtins.RefuseUpdateBeyondDescription(entity, dto.Part, dto.Name, Json.ToText(dto.Joints, "{}"));

        // Only when the text it was computed from moved — the name feeds it too, so a rename is
        // a re-embedding — or when the row predates the column and the backfill never ran.
        // Re-embedding unchanged text is a call for nothing.
        var text = EmbeddingText.For(dto.Name, dto.Description);
        if (text != EmbeddingText.For(entity) || entity.Embedding is null)
            entity.Embedding = await EmbedAsync(text, ct);

        entity.Part = dto.Part;
        entity.Name = dto.Name;
        entity.Description = dto.Description;
        entity.Joints = Json.ToText(dto.Joints, "{}");
        await repository.UpdateAsync(entity, ct);
        return ToDto(entity);
    }

    public async Task DeleteAsync(string id, CancellationToken ct = default)
    {
        Builtins.RefuseDelete("position", id);
        if (!await repository.DeleteAsync(id, ct)) throw new NotFoundException("position", id);
    }

    /// <summary>
    /// As a document: this text is one that gets searched, not one searched with. A failure leaves
    /// as the client's <see cref="UpstreamException"/> and fails the save — see the remarks on the
    /// class.
    /// </summary>
    private async Task<float[]> EmbedAsync(string text, CancellationToken ct) =>
        (await embeddings.EmbedAsync([text], EmbeddingKind.Document, ct))[0];
}
