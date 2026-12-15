using Core.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace Api.Handlers;

/// <summary>
/// Turns the domain exceptions from <c>Core/Exceptions/</c> into status codes, in one place —
/// controllers never catch them.
/// </summary>
public class DomainExceptionHandler : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var (status, title) = exception switch
        {
            NotFoundException => (StatusCodes.Status404NotFound, "Not found"),
            ConflictException => (StatusCodes.Status409Conflict, "Already exists"),
            ReadOnlyEntryException => (ReadOnlyEntryException.Status, "Ships with the app"),
            // An outside service carries its own status: it decided what the caller should do next
            // (429 means retry, 504 means it never answered), and only Integration could read that.
            UpstreamException upstream => (upstream.Status, upstream.Service),
            _ => (0, string.Empty),
        };

        if (status is 0) return false;

        httpContext.Response.StatusCode = status;
        await httpContext.Response.WriteAsJsonAsync(
            new ProblemDetails
            {
                Status = status,
                Title = title,
                Detail = exception.Message,
                Instance = httpContext.Request.Path,
            },
            cancellationToken);
        return true;
    }
}
