using Core.Dtos;
using Core.Interfaces;

namespace Bll.Services;

/// <inheritdoc cref="IDecomposeService"/>
public class DecomposeService(IDecomposeClient client) : IDecomposeService
{
    public Task<DecompositionDto> DecomposeAsync(DecomposeDescriptionDto dto, CancellationToken ct = default) =>
        // Trimmed here rather than in the client: the other side rejects a blank description, and
        // what the user typed in a textarea routinely ends in a newline.
        client.DecomposeAsync(dto.Description.Trim(), dto.Language, ct);
}
