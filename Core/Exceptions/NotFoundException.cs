namespace Core.Exceptions;

/// <summary>
/// The row an operation addressed does not exist. The API turns this into 404 in one place
/// (see the exception handler in <c>Api/</c>), never caught per action.
/// </summary>
public class NotFoundException(string what, string id)
    : Exception($"No {what} with id \"{id}\".")
{
    public string What { get; } = what;
    public string Id { get; } = id;
}
