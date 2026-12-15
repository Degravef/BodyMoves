using Api.Filters;
using Api.Handlers;
using Bll.Services;
using Bll.Validators;
using Core.Interfaces;
using Dal;
using Dal.Repositories;
using FluentValidation;
using Integration.Ai;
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
builder.Services.AddScoped<IDecomposeService, DecomposeService>();
builder.Services.AddValidatorsFromAssemblyContaining<SavePositionValidator>();

// ---- Integration: the Python app of Ai/ (see Ai/AGENTS.md), the only thing reached over HTTP.
// "Ai:BaseUrl" is where it answers; compose overrides it with Ai__BaseUrl so the container finds
// it as "ai" rather than localhost. The timeout is the one that matters — a model call is slow,
// and HttpClient's 100 s default would hold a browser request open far longer than it is worth.
builder.Services.AddHttpClient<IDecomposeClient, DecomposeClient>(client =>
{
    var baseUrl = builder.Configuration["Ai:BaseUrl"] ?? "http://localhost:5300";
    client.BaseAddress = new Uri($"{baseUrl.TrimEnd('/')}/");
    client.Timeout = TimeSpan.FromSeconds(builder.Configuration.GetValue("Ai:TimeoutSeconds", 60));
});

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
