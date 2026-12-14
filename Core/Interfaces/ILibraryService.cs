using Core.Dtos;

namespace Core.Interfaces;

/// <summary>
/// The three tables read as one document — what the Positions tab loads on start-up, so the SPA
/// needs a single round-trip instead of three.
/// </summary>
public interface ILibraryService
{
    Task<LibraryDto> GetAsync(CancellationToken ct = default);
}
