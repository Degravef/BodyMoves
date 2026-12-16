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
using Ai.Decompose;
using Ai.Voyage;
using Anthropic;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration.Json;
using System.Net.Http.Headers;

var builder = WebApplication.CreateBuilder(args);

// ---- The joint table: for every joint, what flex / abd / twist turn about, which way is positive,
// and how far they go. It is a file of its own rather than 200 lines inside appsettings.json, and it
// is inserted FIRST — at the bottom of the configuration chain — so appsettings.json,
// appsettings.Development.json, user-secrets and Joints__… in the environment all override it:
//
//     Joints__knee_L__flex__max=120 dotnet run --project Api/Api.csproj
//
// One entry per centre or LEFT joint; the SPA mirrors the right side, so a limit is written once.
builder.Configuration.Sources.Insert(0, new JsonConfigurationSource
{
    Path = "joints.json",
    Optional = false,
    ReloadOnChange = true,
    FileProvider = builder.Environment.ContentRootFileProvider,
});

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

// ---- Ai: the decomposition call (see Ai/AGENTS.md). One AnthropicClient per process, the way
// the Python app opened one per lifespan: it pools its connections and resolves its credentials
// once, at start-up, so a bad environment fails here rather than on the first request.
//
// The key is NOT read out of configuration unless "Ai:ApiKey" is set: left alone, the SDK resolves
// ANTHROPIC_API_KEY — or an `ant auth login` profile — itself, which is what keeps a machine with
// no key configured at all working. Setting it to an empty string would send an empty key and get
// a 401, so the branch below is not a formality.
//
// The model, the token cap and the timeout are handed to Ai as a plain record — Core carries no
// configuration package, so no tier below this one reads settings.
var decompose = builder.Configuration.GetSection("Ai").Get<DecomposeOptions>() ?? new DecomposeOptions();
builder.Services.AddSingleton(decompose);

builder.Services.AddSingleton(_ =>
{
    var key = builder.Configuration["Ai:ApiKey"];

    // Timeout is PER ATTEMPT, so the number of attempts is pinned here too: at the SDK's default
    // of two retries a 60 s timeout is a three-minute wait with a browser on the other end. One
    // retry covers the blip that a retry is for, and the ceiling stays twice what is configured.
    var timeout = TimeSpan.FromSeconds(decompose.TimeoutSeconds);
    const int retries = 1;

    // Two constructions rather than one with a conditional value, and that is not a style choice:
    // the SDK documents assigning null to ApiKey as CLEARING the credential — "that variable isn't
    // read, and neither are profiles". Leaving the property alone is what makes it resolve
    // ANTHROPIC_API_KEY or an `ant auth login` profile, and an empty string would be sent as a key
    // and come back a 401. So the configured and unconfigured cases are two different objects.
    return string.IsNullOrWhiteSpace(key)
        ? new AnthropicClient { Timeout = timeout, MaxRetries = retries }
        : new AnthropicClient { Timeout = timeout, MaxRetries = retries, ApiKey = key };
});

builder.Services.AddScoped<IDecomposeClient, DecomposeClient>();

// ---- Ai: Voyage, for the embeddings the matching step searches with.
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

// ---- The joint table, bound once and handed to GET /api/joints. A singleton rather than
// IOptions: it is read on every start-up of the SPA and never changes within a process.
builder.Services.AddSingleton<IReadOnlyDictionary<string, JointOptions>>(
    builder.Configuration.GetSection("Joints").Get<Dictionary<string, JointOptions>>()
    ?? new Dictionary<string, JointOptions>());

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
