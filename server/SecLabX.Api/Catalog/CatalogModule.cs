using Microsoft.AspNetCore.Antiforgery;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SecLabX.Api.Accounts;

namespace SecLabX.Api.Catalog;

internal sealed record RequestVerification(string RequestToken);

internal static class CatalogModule
{
    public static void AddCatalog(this IServiceCollection services)
    {
        services.AddDbContext<CatalogDbContext>((sp, db) =>
            db.UseNpgsql(sp.GetRequiredService<IOptions<DatabaseOptions>>().Value.ConnectionString,
                CatalogDbContext.Configure));
        services.AddScoped<PublicationStore>();
    }

    public static void MapCatalog(this IEndpointRouteBuilder endpoints)
    {
        var admin = endpoints.MapGroup("/api/admin").RequireAuthorization(AccountModule.AdminPolicy);

        admin.MapGet("/antiforgery", (HttpContext context, IAntiforgery antiforgery) =>
            new RequestVerification(antiforgery.GetAndStoreTokens(context).RequestToken!))
            .WithName("GetAdminAntiforgery").WithAccessResponses();

        admin.MapGet("/challenges", (PublicationStore store, CancellationToken ct) =>
            store.ListAsync(ct)).WithName("ListPublications").WithAccessResponses();

        admin.MapPost("/challenges", PublishAsync).WithName("PublishChallenge").WithAccessResponses()
            .Produces<PublishedSummary>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .Produces(StatusCodes.Status409Conflict);

        endpoints.MapGet("/api/challenges/{id:guid}", async (Guid id, PublicationStore store, CancellationToken ct) =>
            await store.GetAsync(id, ct) is { } item ? Results.Ok(item) : Results.NotFound())
            .WithName("GetPublishedChallenge")
            .RequireAuthorization(AccountModule.MemberPolicy)
            .Produces<PublishedDetail>()
            .WithAccessResponses()
            .Produces(StatusCodes.Status404NotFound);
    }

    private static RouteHandlerBuilder WithAccessResponses(this RouteHandlerBuilder route) =>
        route.Produces(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status503ServiceUnavailable);

    private static async Task<IResult> PublishAsync(PublishRequest request,
        HttpContext context, IAntiforgery antiforgery, PublicationStore store, CancellationToken ct)
    {
        if (!await antiforgery.IsRequestValidAsync(context)) return Results.Forbid();
        var errors = PublicationStore.Validate(request);
        if (errors.Count > 0) return Results.ValidationProblem(errors);

        var result = await store.PublishAsync(request, ct);
        if (result.Denied) return Results.Forbid();
        return result.Item is { } item ? Results.Created($"/api/challenges/{item.Id}", item) : Results.Conflict();
    }
}
