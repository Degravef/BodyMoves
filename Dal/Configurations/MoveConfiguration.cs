using Core.Constants;
using Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Dal.Configurations;

/// <summary>
/// <c>moves</c>: an ordered list of steps in <c>jsonb</c>. A step's <c>pose</c> is either a built-in
/// pose key (which lives in the SPA, not in the database) or the id of a row in <c>poses</c>, so it is
/// deliberately NOT a foreign key — the business rule is checked in <c>Bll</c> instead.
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

        builder.Property(m => m.Description)
               .HasColumnName("description")
               .HasMaxLength(LibraryFormat.MaxDescription)
               .IsRequired();

        builder.Property(m => m.Steps)
               .HasColumnName("steps")
               .HasColumnType("jsonb")
               .IsRequired();
    }
}
