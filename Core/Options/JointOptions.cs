namespace Core.Options;

/// <summary>
/// What a joint may do, bound from the <c>Joints</c> section of configuration in
/// <c>Api/Program.cs</c> and handed to the SPA by <c>GET /api/joints</c>. Plain records so that
/// <c>Core</c> keeps taking no package — nothing below <c>Api</c> reads configuration.
///
/// The table itself is <c>Api/joints.json</c>, one entry per centre or LEFT joint; the right side
/// is mirrored in the SPA, so a limit is written once and holds for both arms.
/// </summary>
public record JointOptions
{
    /// <summary>
    /// The three channels outermost-first, e.g. <c>["twist", "flex", "abd"]</c>: the rotations are
    /// composed in this order, so the LAST one is applied first. Absent means
    /// <c>flex · abd · twist</c>, which is what all but three joints use — the pelvis, the ankle
    /// and the thumb's base turn about their long axis outermost, so that what hangs below them
    /// can point somewhere other than the parent does.
    ///
    /// A locked channel may stay in the list: the identity rotation composes the same anywhere.
    /// </summary>
    public string[]? Order { get; init; }

    /// <summary>Bending in the joint's main plane — forward/back for a limb, curling for a finger.</summary>
    public ChannelOptions Flex { get; init; } = new();

    /// <summary>Swinging sideways out of that plane — abduction, leaning, spreading.</summary>
    public ChannelOptions Abd { get; init; } = new();

    /// <summary>Rotation about the segment's own long axis.</summary>
    public ChannelOptions Twist { get; init; } = new();
}

/// <summary>
/// One rotation channel: which local axis it turns about, which way is positive, and how far it
/// goes each way in degrees.
/// </summary>
public record ChannelOptions
{
    /// <summary><c>x</c>, <c>y</c> or <c>z</c> — the joint's own local axis, not a world one.</summary>
    public string Axis { get; init; } = "x";

    /// <summary>
    /// <c>+1</c> or <c>-1</c>: which way round that axis the positive degrees go. This is what
    /// makes one channel value mean the same thing on both sides — mirroring a joint to the right
    /// flips the sign of its y- and z-axis channels, so <c>abd: 90</c> raises both arms outward.
    /// </summary>
    public int Sign { get; init; } = 1;

    /// <summary>How far the channel goes the negative way, in degrees.</summary>
    public double Min { get; init; }

    /// <summary>How far it goes the positive way, in degrees.</summary>
    public double Max { get; init; }

    /// <summary>
    /// What a positive value does, in English, as the slider's description. The SPA's
    /// <c>i18n</c> dictionaries are keyed by this exact text, so a translated channel keeps its
    /// translation as long as the wording here is left alone.
    /// </summary>
    public string Label { get; init; } = string.Empty;
}
