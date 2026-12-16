using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dal.Migrations
{
    /// <summary>
    /// Every joint now has the same three channels — <c>flex</c>, <c>abd</c> and <c>twist</c> — so
    /// that one configuration file can describe the whole skeleton (see <c>Api/joints.json</c>).
    /// The names that said the same thing in a joint's own vocabulary are renamed to them:
    ///
    ///   bend · dev · inv · spread · elev  →  abd      (a sideways swing out of the main plane)
    ///   protract                          →  twist    (a rotation about the segment's long axis)
    ///
    /// The rotation itself does not move: the axis, the sign and the limits each channel had are
    /// what <c>Api/joints.json</c> was generated from. Only the key inside the <c>jsonb</c> changes,
    /// and this is where the rows written before it get the new one — both the <c>builtin:</c> ones
    /// the <c>SeedBuiltins</c> migration inserted (an applied migration never changes, so it still
    /// writes the old names and this one corrects them) and anything the user saved since.
    ///
    /// A joint never carried two of these at once, so no rename collides with a key already there.
    /// </summary>
    public partial class RenameChannelsToFlexAbdTwist : Migration
    {
        /// <summary>
        /// Rewrite every <c>{ joint: { channel: degrees } }</c> document, renaming the channels of
        /// each joint through <paramref name="rename"/>. The <c>WHERE</c> matters twice over: it
        /// leaves rows that have nothing to rename alone, and it keeps <c>jsonb_object_agg</c> away
        /// from an empty <c>{}</c>, over which it would aggregate to NULL.
        /// </summary>
        private static string Rewrite(string table, string rename, string match) =>
            $"""
             UPDATE {table} SET joints = (
                 SELECT jsonb_object_agg(joint.key, (
                     SELECT jsonb_object_agg({rename}, channel.value)
                     FROM jsonb_each(joint.value) AS channel))
                 FROM jsonb_each(joints) AS joint)
             WHERE joints::text ~ '"({match})"\s*:';
             """;

        private const string ToAbdTwist =
            "CASE channel.key WHEN 'bend' THEN 'abd' WHEN 'dev' THEN 'abd' WHEN 'inv' THEN 'abd' "
            + "WHEN 'spread' THEN 'abd' WHEN 'elev' THEN 'abd' WHEN 'protract' THEN 'twist' "
            + "ELSE channel.key END";

        /// <summary>
        /// The inverse is not one rule but one per joint, because five names collapsed into
        /// <c>abd</c>: a finger or toe spreads, a wrist deviates, the trunk leans, a foot inverts,
        /// a collarbone shrugs — and a shoulder or hip really did abduct, so theirs stays.
        /// </summary>
        private const string FromAbdTwist =
            "CASE WHEN channel.key = 'abd' THEN CASE "
            + "WHEN joint.key ~ '^(index|middle|ring|pinky|thumb)_' THEN 'spread' "
            + "WHEN joint.key ~ '^(bigtoe|toe[2-5])_' THEN 'spread' "
            + "WHEN joint.key ~ '^wrist' THEN 'dev' "
            + "WHEN joint.key ~ '^ankle' THEN 'inv' "
            + "WHEN joint.key ~ '^clavicle' THEN 'elev' "
            + "WHEN joint.key IN ('pelvis', 'spine', 'chest', 'neck', 'head') THEN 'bend' "
            + "ELSE 'abd' END "
            + "WHEN channel.key = 'twist' AND joint.key ~ '^clavicle' THEN 'protract' "
            + "ELSE channel.key END";

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            const string match = "bend|dev|inv|spread|elev|protract";
            migrationBuilder.Sql(Rewrite("positions", ToAbdTwist, match));
            migrationBuilder.Sql(Rewrite("poses", ToAbdTwist, match));
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            const string match = "abd|twist";
            migrationBuilder.Sql(Rewrite("positions", FromAbdTwist, match));
            migrationBuilder.Sql(Rewrite("poses", FromAbdTwist, match));
        }
    }
}
