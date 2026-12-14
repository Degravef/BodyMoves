namespace Core.Exceptions;

/// <summary>A row with that id already exists. Turned into 409 by the API's exception handler.</summary>
public class ConflictException(string what, string id)
    : Exception($"A {what} with id \"{id}\" already exists.")
{
    public string What { get; } = what;
    public string Id { get; } = id;
}
