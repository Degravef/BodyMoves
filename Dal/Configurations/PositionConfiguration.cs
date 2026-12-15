using Core.Constants;
using Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Pgvector;

namespace Dal.Configurations;

/// <summary>
/// <c>positions</c>: the position itself in a <c>jsonb</c> column, the body part it belongs to, and
/// the user's description.
/// </summary>
public class PositionConfiguration : IEntityTypeConfiguration<Position>
{
    public void Configure(EntityTypeBuilder<Position> builder)
    {
        builder.ToTable("positions");

        // The SPA generates the id ("user:…") and an exported file carries it, so the client id IS the
        // key: a file can be re-imported without its entries turning into duplicates.
        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id)
               .HasColumnName("id")
               .HasMaxLength(LibraryFormat.MaxId)
               .ValueGeneratedNever();

        builder.Property(p => p.Part)
               .HasColumnName("part")
               .HasMaxLength(16)
               .IsRequired();

        builder.Property(p => p.Name)
               .HasColumnName("name")
               .HasMaxLength(LibraryFormat.MaxName)
               .IsRequired();

        // Prose, and the text the embedding is computed from. Required at the column so a row can
        // never be nameless-in-meaning, but it defaults to empty: the rows written before this
        // column existed have nothing to put there, and the matching falls back to the name.
        builder.Property(p => p.Description)
               .HasColumnName("description")
               .HasMaxLength(LibraryFormat.MaxDescription)
               .IsRequired()
               .HasDefaultValue(string.Empty);

        builder.Property(p => p.Joints)
               .HasColumnName("joints")
               .HasColumnType("jsonb")
               .IsRequired();

        // The description as a vector. Core holds a float[] and knows nothing of pgvector, so the
        // conversion to the provider's type happens here — the same split as Joints, which is a
        // string there and jsonb here.
        builder.Property(p => p.Embedding)
               .HasColumnName("embedding")
               .HasColumnType($"vector({Embeddings.Dimensions})")
               .HasConversion(
                   v => new Vector(v),
                   v => v.ToArray(),
                   // A converted array needs a comparer, or EF compares the references and misses
                   // an embedding written into the array of a tracked entity. The hash only has to
                   // agree with the equality above, so three values stand in for a thousand.
                   new ValueComparer<float[]>(
                       (a, b) => a!.SequenceEqual(b!),
                       v => v.Length == 0 ? 0 : HashCode.Combine(v.Length, v[0], v[v.Length - 1]),
                       v => v.ToArray()));

        // The Positions tab always reads one part at a time.
        builder.HasIndex(p => p.Part).HasDatabaseName("ix_positions_part");

        // No vector index, deliberately. HNSW pays for itself in the tens of thousands of rows; a
        // library of this size is an exact scan of a few hundred vectors behind the part filter
        // above, which is both faster to reach and exact rather than approximate. Adding one later
        // is a migration of one line and changes nothing else.

        // Postgres checks the part itself, so a bad row cannot be written around the API.
        builder.ToTable(t => t.HasCheckConstraint(
            "ck_positions_part",
            $"part IN ({string.Join(", ", BodyParts.All.Select(p => $"'{p}'"))})"));
    }
}
