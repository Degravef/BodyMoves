using Api.Filters;
using Api.Handlers;
using Bll.Services;
using Bll.Validators;
using Core.Constants;
using Core.Interfaces;
using Dal;
using Dal.Repositories;
using FluentValidation;
using Core.Options;
using Integration.Ai;
using Integration.Voyage;
using Microsoft.EntityFrameworkCore;
using System.Net.Http.Headers;

var builder = WebApplication.CreateBuilder(args);

// ---- Dal: the Postgres database (see compose.yaml for the container it points at)
// UseVector is what teaches Npgsql the pgvector types behind the embedding column of positions;
// without it the mapping in PositionConfiguration cannot be written at all.
builder.Services.AddDbContext<BodyMovesDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("BodyMoves"),
        npgsql => npgsql.UseVector()));

builder.Services.AddScoped<IPositionRepository, PositionRepository>();
builder.Services.AddScoped<IPoseRepository, PoseRepository>();
builder.Services.AddScoped<IMoveRepository, MoveRepository>();

// ---- Bll: services and the FluentValidation validators behind ValidationFilter
builder.Services.AddScoped<IPositionService, PositionService>();
builder.Services.AddScoped<IPoseService, PoseService>();
builder.Services.AddScoped<IMoveService, MoveService>();
builder.Services.AddScoped<ILibraryService, LibraryService>();
builder.Services.AddScoped<IDecomposeService, DecomposeService>();
builder.Services.AddScoped<IPositionMatchService, PositionMatchService>();
builder.Services.AddScoped<IEmbeddingBackfillService, EmbeddingBackfillService>();
builder.Services.AddValidatorsFromAssemblyContaining<SavePositionValidator>();

// The matching threshold and how many neighbours come back. Bound here and handed to Bll as a
// plain record: Core carries no configuration package, so no tier below this one reads settings.
builder.Services.AddSingleton(
    builder.Configuration.GetSection("Matching").Get<MatchingOptions>() ?? new MatchingOptions());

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

// ---- Integration: Voyage, for the embeddings the matching step searches with.
// The key is NOT in appsettings.json — it comes from user-secrets in development or from
// Voyage__ApiKey in the environment, like any other credential. The model is configurable but
// must answer in Embeddings.Dimensions: the width is baked into the vector column, and the client
// refuses an answer of any other size rather than writing a row nothing can be compared with.
builder.Services
       .AddHttpClient(nameof(VoyageClient), client =>
       {
           // MongoDB's host, not Voyage's own: Voyage is theirs now, and the Atlas Embedding API
           // is where a key issued today is accepted. Same wire, same model names. Regional
           // variants exist (eu. / us. / aws.) and are a change to Voyage:BaseUrl, nothing more.
           var baseUrl = builder.Configuration["Voyage:BaseUrl"] ?? "https://ai.mongodb.com";
           client.BaseAddress = new Uri($"{baseUrl.TrimEnd('/')}/");
           client.Timeout = TimeSpan.FromSeconds(builder.Configuration.GetValue("Voyage:TimeoutSeconds", 30));

           var key = builder.Configuration["Voyage:ApiKey"];
           if (!string.IsNullOrWhiteSpace(key))
               client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", key);
       })
       .AddTypedClient<IEmbeddingClient>(http => new VoyageClient(
           http,
           builder.Configuration["Voyage:Model"] ?? Embeddings.DefaultModel));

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
