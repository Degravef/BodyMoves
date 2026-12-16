using Core.Options;
using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers;

/// <summary>
/// What every joint may do — the axes, the directions and the limits of its <c>flex</c>,
/// <c>abd</c> and <c>twist</c> channels. The SPA reads this once, before it bootstraps, and
/// builds its skeleton from it; the table itself is <c>Api/joints.json</c>, overridable from
/// <c>appsettings.json</c> or the environment (see <c>Program.cs</c>).
///
/// One entry per centre or LEFT joint, keyed by joint name: the SPA mirrors the right side on its
/// own, which is what keeps one written limit true for both arms. A channel with
/// <c>min</c> = <c>max</c> = 0 is locked — the joint does not have it, and the app gives the user
/// no way to touch it.
/// </summary>
[ApiController]
[Route("api/[controller]")]
public class JointsController(IReadOnlyDictionary<string, JointOptions> joints) : ControllerBase
{
    [HttpGet]
    public ActionResult<IReadOnlyDictionary<string, JointOptions>> Get() => Ok(joints);
}
