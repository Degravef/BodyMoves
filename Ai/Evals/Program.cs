using System.Text.Json;
using Ai.Decompose;
using Anthropic;
using Core.Dtos;
using Core.Exceptions;
using Core.Options;
using Microsoft.Extensions.Configuration;

// Replays the golden cases of `cases.json` against the real model and reports what drifted.
//
// A prompt has no unit test: changing a sentence of `DecomposePrompt.System` breaks nothing a
// compiler sees, and the answer stays well-formed because the schema keeps it well-formed. What a
// wording change moves is WHICH parts come back and WHAT lands in the constraints — so that is
// what a case pins down: the exact set of (part, side) the answer must hold, and the substrings
// the constraints have to mention.
//
//     dotnet run --project Ai/Evals/Evals.csproj               # every case
//     dotnet run --project Ai/Evals/Evals.csproj -- weight bu  # only the cases whose name contains one of these
//
// One model call per case, so it needs credentials and it costs something. It reads them where
// the API reads them when it runs on the host — "Ai:ApiKey" in the user-secrets store Api.csproj
// and Evals.csproj share — and falls back on what the SDK resolves by itself (ANTHROPIC_API_KEY,
// or an `ant auth login` profile) when nothing is configured. Exits non-zero as soon as one case
// fails, which is what makes it usable from a script.

var casesFile = Path.Combine(AppContext.BaseDirectory, "cases.json");
var cases = JsonSerializer.Deserialize<CaseFile>(
    File.ReadAllText(casesFile),
    new JsonSerializerOptions(JsonSerializerDefaults.Web))!.Cases;

if (args.Length > 0)
    cases = [.. cases.Where(c => args.Any(pattern => c.Name.Contains(pattern, StringComparison.OrdinalIgnoreCase)))];

if (cases.Count is 0)
{
    Console.WriteLine($"no case matches {string.Join(' ', args)}");
    return 1;
}

// The same two objects Api/Program.cs builds, from the same two sources and in the same order —
// so `Ai__Model=claude-sonnet-5 dotnet run …` swaps the model for a run here exactly as it does
// for the API.
var configuration = new ConfigurationBuilder()
    .AddUserSecrets(typeof(Program).Assembly, optional: true)
    .AddEnvironmentVariables()
    .Build();

var options = configuration.GetSection("Ai").Get<DecomposeOptions>() ?? new DecomposeOptions();
var apiKey = configuration["Ai:ApiKey"];

using var claude = new AnthropicClient
{
    Timeout = TimeSpan.FromSeconds(options.TimeoutSeconds),
    ApiKey = string.IsNullOrWhiteSpace(apiKey) ? null : apiKey,
};

var client = new DecomposeClient(claude, options);
Console.WriteLine($"{cases.Count} case(s), {options.Model}\n");

var results = await Task.WhenAll(cases.Select(Run));

var failed = 0;
foreach (var (name, failures) in results)
{
    Console.WriteLine($"{(failures.Count is 0 ? "pass" : "FAIL")}  {name}");
    foreach (var failure in failures) Console.WriteLine($"        {failure}");
    if (failures.Count is not 0) failed++;
}

Console.WriteLine($"\n{results.Length - failed}/{results.Length} cases pass");
return failed is 0 ? 0 : 1;

async Task<(string Name, IReadOnlyList<string> Failures)> Run(Case @case)
{
    try
    {
        var decomposition = await client.DecomposeAsync(@case.Description, @case.Language);
        return (@case.Name, Failures(@case, decomposition));
    }
    // A failed call is a failed case, not a crashed run — one unreachable model should still
    // leave the other five cases' verdicts on screen. The SDK's own message is appended to the
    // sentence: that sentence is written for someone using the SPA, and what a failing run needs
    // is the reason, not the reassurance.
    catch (UpstreamException e)
    {
        var cause = e.InnerException is { } inner ? $" ({inner.Message})" : string.Empty;
        return (@case.Name, [$"the call failed: {e.Message}{cause}"]);
    }
}

// Everything wrong with this answer, so one run says all of it rather than the first thing.
static List<string> Failures(Case @case, DecompositionDto decomposition)
{
    var failures = new List<string>();

    var expected = @case.Parts.Select(p => (p.Part, p.Side)).ToHashSet();
    var found = decomposition.Parts.Select(p => (p.Part, p.Side)).ToHashSet();

    foreach (var (part, side) in expected.Except(found).OrderBy(p => p))
        failures.Add($"missing part {part}/{side ?? "—"}");
    foreach (var (part, side) in found.Except(expected).OrderBy(p => p))
        failures.Add($"unasked part {part}/{side ?? "—"}");

    var constraints = Normalise(string.Join(" | ", decomposition.Constraints));
    foreach (var expectation in @case.Constraints.Where(e => !constraints.Contains(Normalise(e))))
        failures.Add($"no constraint mentions '{expectation}'");

    return failures;
}

// Answers come back in whatever the description was written in, so a constraint is matched
// loosely: case folded, and with the spaces collapsed ("70 %" and "70%" are the same promise).
static string Normalise(string text) =>
    string.Join(' ', text.ToLowerInvariant().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries))
          .Replace(" %", "%");

/// <summary>The shape of <c>cases.json</c> — <c>comment</c> is read past.</summary>
internal sealed record CaseFile(IReadOnlyList<Case> Cases);

/// <summary>
/// One golden case: a description in, and what the answer has to say about it. <c>Parts</c> is the
/// exact set — a part that is there and should not be is as much a failure as a missing one;
/// <c>Constraints</c> are substrings, each of which has to turn up somewhere in the list.
/// </summary>
internal sealed record Case(
    string Name,
    string Description,
    string? Language,
    IReadOnlyList<ExpectedPart> Parts,
    IReadOnlyList<string> Constraints);

internal sealed record ExpectedPart(string Part, string? Side);
