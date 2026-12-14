using Core.Constants;
using Core.Dtos;
using Core.Interfaces;

namespace Bll.Services;

/// <inheritdoc cref="ILibraryService"/>
public class LibraryService(
    IPositionRepository positions,
    IPoseRepository poses,
    IMoveRepository moves) : ILibraryService
{
    public async Task<LibraryDto> GetAsync(CancellationToken ct = default)
    {
        var allPositions = await positions.GetAllAsync(null, ct);
        var byPart = BodyParts.All.ToDictionary(
            part => part,
            part => (IReadOnlyList<PositionDto>)
                [.. allPositions.Where(p => p.Part == part).Select(PositionService.ToDto)]);

        return new LibraryDto(
            LibraryFormat.Name,
            LibraryFormat.Version,
            byPart,
            [.. (await poses.GetAllAsync(ct)).Select(PoseService.ToDto)],
            [.. (await moves.GetAllAsync(ct)).Select(MoveService.ToDto)]);
    }
}
