using Core.Constants;
using Core.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Dal.Configurations;

/// <summary>
/// <c>poses</c>: a whole-body pose — sided joint names in <c>jsonb</c>, plus the root offset. No body
/// part column: a pose covers the whole skeleton.
/// </summary>
public class PoseConfiguration : IEntityTypeConfiguration<Pose>
{
    public void Configure(EntityTypeBuilder<Pose> builder)
    {
        builder.ToTable("poses");

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id)
               .HasColumnName("id")
               .HasMaxLength(LibraryFormat.MaxId)
               .ValueGeneratedNever();

        builder.Property(p => p.Description)
               .HasColumnName("description")
               .HasMaxLength(LibraryFormat.MaxDescription)
               .IsRequired();

        builder.Property(p => p.Joints)
               .HasColumnName("joints")
               .HasColumnType("jsonb")
               .IsRequired();

        builder.Property(p => p.Root)
               .HasColumnName("root")
               .HasColumnType("jsonb")
               .IsRequired();
    }
}
