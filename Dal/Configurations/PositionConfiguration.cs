using Core.Constants;
using Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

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

        builder.Property(p => p.Description)
               .HasColumnName("description")
               .HasMaxLength(LibraryFormat.MaxDescription)
               .IsRequired();

        builder.Property(p => p.Joints)
               .HasColumnName("joints")
               .HasColumnType("jsonb")
               .IsRequired();

        // The Positions tab always reads one part at a time.
        builder.HasIndex(p => p.Part).HasDatabaseName("ix_positions_part");

        // Postgres checks the part itself, so a bad row cannot be written around the API.
        builder.ToTable(t => t.HasCheckConstraint(
            "ck_positions_part",
            $"part IN ({string.Join(", ", BodyParts.All.Select(p => $"'{p}'"))})"));
    }
}
