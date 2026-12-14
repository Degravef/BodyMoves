using Core.Dtos;
using Core.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers;

/// <summary>
/// The three tables in one document, shaped like the file the Positions tab exports. The SPA reads
/// this once on start-up instead of calling the three collection endpoints.
/// </summary>
[ApiController]
[Route("api/[controller]")]
public class LibraryController(ILibraryService library) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<LibraryDto>> Get(CancellationToken ct) => Ok(await library.GetAsync(ct));
}
