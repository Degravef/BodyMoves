using Core.Dtos;
using Core.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers;

/// <summary>Whole-body poses — the ★ entries of the pose bar.</summary>
[ApiController]
[Route("api/[controller]")]
public class PosesController(IPoseService poses) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<PoseDto>>> GetAll(CancellationToken ct) =>
        Ok(await poses.GetAllAsync(ct));

    [HttpGet("{id}")]
    public async Task<ActionResult<PoseDto>> Get(string id, CancellationToken ct) =>
        await poses.GetAsync(id, ct) is { } pose ? Ok(pose) : NotFound();

    [HttpPost]
    public async Task<ActionResult<PoseDto>> Create(SavePoseDto dto, CancellationToken ct)
    {
        var created = await poses.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<PoseDto>> Update(string id, SavePoseDto dto, CancellationToken ct) =>
        Ok(await poses.UpdateAsync(id, dto, ct));

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id, CancellationToken ct)
    {
        await poses.DeleteAsync(id, ct);
        return NoContent();
    }
}
