using System.Text.Json;
using Core.Constants;

namespace Ai.Decompose;

/// <summary>
/// The prompt that steers the decomposition, and the schema the answer is constrained to.
///
/// Both live next to the only thing that uses them. They move to a file of their own once there
/// is a second prompt — a prompt is content, and a wording change buried in a client is a change
/// nobody reviews.
///
/// Nothing here is parsed out of prose: <see cref="Schema"/> goes to <c>output_config.format</c>,
/// so the model answers in the shape of <see cref="Core.Dtos.DecompositionDto"/> or it does not
/// answer at all. The schema is built from <see cref="BodyParts"/> and <see cref="Sides"/> rather
/// than written out, so the wire values cannot drift from the ones the rest of the solution uses.
/// </summary>
internal static class DecomposePrompt
{
    /// <summary>
    /// What the model is asked to do. Changing a sentence here breaks nothing a compiler sees,
    /// and nothing in this repository catches the regression either: the schema keeps the answer
    /// well-formed whatever the wording says, so what moves is WHICH parts come back. Check a
    /// prompt edit by hand, against the SPA, and say so in the commit message.
    ///
    /// Concatenated rather than written as a raw string literal, on purpose: a paragraph of this
    /// prompt is ONE line, and the breaks below are the file's margin, not the prompt's. A raw
    /// literal would put a newline at every one of them — a different prompt, silently, with the
    /// evals as the only thing that would notice.
    /// </summary>
    public const string System =
        "You split a free-text description of a body pose — often a martial-arts stance — into the " +
        "body parts it talks about and the constraints that apply to the whole body.\n" +
        "\n" +
        "A part description goes to `parts`. Use only these `part` values: hand, arm, leg, foot, " +
        "torso. `side` is \"left\" or \"right\" for hand, arm, leg and foot; it is null for the torso, " +
        "which sits on the centre line, and null when the text never says which side. When something " +
        "applies to both sides, emit one entry per side rather than one entry for the pair. Each " +
        "`description` must read on its own, without the original text next to it.\n" +
        "\n" +
        "Everything that is not about one part alone goes to `constraints`, as one short sentence " +
        "each: weight distribution (\"70 % of the weight on the back leg\"), facing and orientation, " +
        "overall height, balance, the name of the stance when it is given. Keep the numbers exactly " +
        "as written.\n" +
        "\n" +
        "Describe only what the text says. Do not complete a pose with what usually goes with it, and " +
        "do not emit a part the text is silent about.\n" +
        "\n" +
        "Example — \"gong bu, poing droit tendu vers l'avant, 70 % du poids sur la jambe arrière\":\n" +
        "parts = [{\"part\": \"arm\", \"side\": \"right\", \"description\": \"Bras droit tendu vers l'avant.\"},\n" +
        "         {\"part\": \"hand\", \"side\": \"right\", \"description\": \"Main droite fermée en poing.\"}]\n" +
        "constraints = [\"Posture gong bu.\", \"70 % du poids sur la jambe arrière.\"]\n" +
        "The legs are absent: \"gong bu\" names the stance, it does not describe a leg.";

    /// <summary>
    /// What the user turn says on top of the description: which language to answer in. Left out,
    /// the decomposition answers in the language the description is written in.
    /// </summary>
    public static string UserTurn(string description, string? language)
    {
        var answerIn = language is null
            ? "Answer in the language the description is written in."
            : $"Answer in {language}.";

        return $"{answerIn}\n\nDescription:\n{description}";
    }

    /// <summary>
    /// The JSON Schema <c>DecompositionDto</c> is read back out of — one object, two arrays.
    ///
    /// <c>additionalProperties: false</c> and a <c>required</c> that names every property on both
    /// objects: a constrained answer that may leave a field out is one the caller has to check for
    /// nulls, and <c>side</c> is the only thing here that is legitimately absent — so it is typed
    /// as nullable rather than left optional.
    /// </summary>
    public static IReadOnlyDictionary<string, JsonElement> Schema { get; } = Object(
        properties: new Dictionary<string, object>
        {
            ["parts"] = new
            {
                type = "array",
                description = "One entry per body part the description talks about, per side.",
                items = new
                {
                    type = "object",
                    properties = new Dictionary<string, object>
                    {
                        ["part"] = new
                        {
                            type = "string",
                            // The five side-less parts of the skeleton, straight from the constant
                            // the SPA, the API and the `part` column already agree on.
                            @enum = BodyParts.All,
                        },
                        // anyOf rather than a nullable type with a nullable enum: the structured
                        // output validator rejects `"type": ["string", "null"]` next to an `enum`
                        // ("Enum value 'left' does not match declared type"), so the two cases are
                        // spelled as two alternatives instead of one widened one.
                        ["side"] = new
                        {
                            anyOf = new object[]
                            {
                                new { type = "string", @enum = Sides.All },
                                new { type = "null" },
                            },
                            description = "null for the torso, and when the text never says a side.",
                        },
                        ["description"] = new
                        {
                            type = "string",
                            description = "Self-contained: it reads without the original description next to it.",
                        },
                    },
                    required = new[] { "part", "side", "description" },
                    additionalProperties = false,
                },
            },
            ["constraints"] = new
            {
                type = "array",
                description = "What applies to the body as a whole, one short sentence each.",
                items = new { type = "string" },
            },
        },
        required: ["parts", "constraints"]);

    /// <summary>
    /// The top-level object, as the loose <c>Dictionary&lt;string, JsonElement&gt;</c> the SDK
    /// takes. Anonymous types do the nesting; only the root has to be spelled out this way.
    /// </summary>
    private static Dictionary<string, JsonElement> Object(
        Dictionary<string, object> properties,
        string[] required) => new()
        {
            ["type"] = JsonSerializer.SerializeToElement("object"),
            ["properties"] = JsonSerializer.SerializeToElement(properties),
            ["required"] = JsonSerializer.SerializeToElement(required),
            ["additionalProperties"] = JsonSerializer.SerializeToElement(false),
        };
}
