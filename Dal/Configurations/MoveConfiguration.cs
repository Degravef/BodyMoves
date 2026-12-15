using Core.Constants;
using Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Dal.Configurations;

/// <summary>
/// <c>moves</c>: an ordered list of steps in <c>jsonb</c>. A step's <c>pose</c> is the id of a row
/// in <c>poses</c> — including the <c>builtin:pose:…</c> ones since they were seeded — but it is
/// deliberately NOT a foreign key: the business rule is checked in <c>Bll</c> instead, and a step
/// may still name a pose the SPA has not caught up with.
/// </summary>
public class MoveConfiguration : IEntityTypeConfiguration<Move>
{
    public void Configure(EntityTypeBuilder<Move> builder)
    {
        builder.ToTable("moves");

        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id)
               .HasColumnName("id")
               .HasMaxLength(LibraryFormat.MaxId)
               .ValueGeneratedNever();

        builder.Property(m => m.Name)
               .HasColumnName("name")
               .HasMaxLength(LibraryFormat.MaxName)
               .IsRequired();

        builder.Property(m => m.Steps)
               .HasColumnName("steps")
               .HasColumnType("jsonb")
               .IsRequired();
    }
}
