using Core.Dtos;
using Core.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers;

/// <summary>
/// The first two steps of pose generation: the free text typed in the inspector's
/// natural-description form, split into what each body part does and what holds for the whole
/// body — and then, for each part, what the saved library already holds that looks like it.
///
/// The splitting is a model call made in <c>Ai/</c> and the matching happens here, where the
/// database is; both are in this process, so the SPA talks to one host and no credential leaves
/// the backend. The steps that follow — generating the parts the library is missing, recomposing,
/// checking the joint and gravity constraints — will grow behind this same route.
/// </summary>
[ApiController]
[Route("api/[controller]")]
public class DecomposeController(IDecomposeService decompose) : ControllerBase
{
    /// <summary>
    /// Splits a description into per-part descriptions plus the global constraints, each part
    /// carrying the saved positions that already match it — empty when the library holds none.
    /// </summary>
    [HttpPost]
    public async Task<ActionResult<MatchedDecompositionDto>> Post(DecomposeDescriptionDto dto, CancellationToken ct) =>
        Ok(await decompose.DecomposeAsync(dto, ct));
}
