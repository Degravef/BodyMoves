using Core.Constants;
using Core.Dtos;
using Core.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers;

/// <summary>
/// Saved positions of one body part — what the Positions tab lists under hand, arm, leg, foot and
/// torso. The entries that ship with the app are here too, as <c>builtin:</c> rows: they have to
/// be, or the matching step could not search them. What keeps them read-only is
/// <c>Bll/Builtins.cs</c> — only a built-in position's description may be edited.
/// </summary>
[ApiController]
[Route("api/[controller]")]
public class PositionsController(IPositionService positions, IEmbeddingBackfillService backfill) : ControllerBase
{
    /// <summary>Every saved position, or only those of one body part.</summary>
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<PositionDto>>> GetAll(
        [FromQuery] string? part,
        CancellationToken ct)
    {
        if (part is not null && !BodyParts.IsValid(part))
            return BadRequest(new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Unknown body part",
                Detail = $"'part' must be one of: {string.Join(", ", BodyParts.All)}.",
            });

        return Ok(await positions.GetAllAsync(part, ct));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<PositionDto>> Get(string id, CancellationToken ct) =>
        await positions.GetAsync(id, ct) is { } position ? Ok(position) : NotFound();

    [HttpPost]
    public async Task<ActionResult<PositionDto>> Create(SavePositionDto dto, CancellationToken ct)
    {
        var created = await positions.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<PositionDto>> Update(string id, SavePositionDto dto, CancellationToken ct) =>
        Ok(await positions.UpdateAsync(id, dto, ct));

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id, CancellationToken ct)
    {
        await positions.DeleteAsync(id, ct);
        return NoContent();
    }

    /// <summary>
    /// Embeds the positions saved before the <c>embedding</c> column existed, so that the matching
    /// step can see them. Run it once after the migration.
    ///
    /// Nothing calls it on its own and it is not idempotent-by-accident: a position written since
    /// is embedded as it is written, so a second run finds nothing to do and answers 0.
    /// </summary>
    [HttpPost("reembed")]
    public async Task<ActionResult<BackfillResultDto>> Reembed(CancellationToken ct) =>
        Ok(new BackfillResultDto(await backfill.BackfillAsync(ct)));
}
