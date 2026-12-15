using Core.Dtos;
using Core.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers;

/// <summary>
/// The first step of pose generation: the free text typed in the inspector's natural-description
/// form, split into what each body part does and what holds for the whole body.
///
/// The work happens in the Python app of <c>Ai/</c>; this API is its front door, so the SPA talks
/// to one host and the model credentials never leave the backend.
/// </summary>
[ApiController]
[Route("api/[controller]")]
public class DecomposeController(IDecomposeService decompose) : ControllerBase
{
    /// <summary>Splits a description into per-part descriptions plus the global constraints.</summary>
    [HttpPost]
    public async Task<ActionResult<DecompositionDto>> Post(DecomposeDescriptionDto dto, CancellationToken ct) =>
        Ok(await decompose.DecomposeAsync(dto, ct));
}
