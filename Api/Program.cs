using Api.Filters;
using Api.Handlers;
using Bll.Services;
using Bll.Validators;
using Core.Interfaces;
using Dal;
using Dal.Repositories;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// ---- Dal: the Postgres database (see compose.yaml for the container it points at)
builder.Services.AddDbContext<BodyMovesDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("BodyMoves")));

builder.Services.AddScoped<IPositionRepository, PositionRepository>();
builder.Services.AddScoped<IPoseRepository, PoseRepository>();
builder.Services.AddScoped<IMoveRepository, MoveRepository>();

// ---- Bll: services and the FluentValidation validators behind ValidationFilter
builder.Services.AddScoped<IPositionService, PositionService>();
builder.Services.AddScoped<IPoseService, PoseService>();
builder.Services.AddScoped<IMoveService, MoveService>();
builder.Services.AddScoped<ILibraryService, LibraryService>();
builder.Services.AddValidatorsFromAssemblyContaining<SavePositionValidator>();

// ---- Api
builder.Services.AddControllers(options => options.Filters.Add<ValidationFilter>());
builder.Services.AddExceptionHandler<DomainExceptionHandler>();
builder.Services.AddProblemDetails();

// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

var app = builder.Build();

app.UseExceptionHandler();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}
else
{
    app.UseHttpsRedirection();
}

app.MapControllers();

app.Run();
