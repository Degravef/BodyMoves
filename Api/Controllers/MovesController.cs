using Core.Dtos;
using Core.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers;

/// <summary>Moves — an ordered list of poses to blend through.</summary>
[ApiController]
[Route("api/[controller]")]
public class MovesController(IMoveService moves) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<MoveDto>>> GetAll(CancellationToken ct) =>
        Ok(await moves.GetAllAsync(ct));

    [HttpGet("{id}")]
    public async Task<ActionResult<MoveDto>> Get(string id, CancellationToken ct) =>
        await moves.GetAsync(id, ct) is { } move ? Ok(move) : NotFound();

    [HttpPost]
    public async Task<ActionResult<MoveDto>> Create(SaveMoveDto dto, CancellationToken ct)
    {
        var created = await moves.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<MoveDto>> Update(string id, SaveMoveDto dto, CancellationToken ct) =>
        Ok(await moves.UpdateAsync(id, dto, ct));

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id, CancellationToken ct)
    {
        await moves.DeleteAsync(id, ct);
        return NoContent();
    }
}
