using System.Text.Json;

namespace Bll;

/// <summary>
/// The one place the <c>jsonb</c> payloads cross between the wire and the entities.
///
/// DTOs carry <see cref="JsonElement"/> so the API emits real JSON objects rather than escaped
/// strings; entities carry the raw text, because <c>Core</c> takes no serializer dependency.
/// </summary>
internal static class Json
{
    /// <summary>The JSON text to store, or the fallback when the caller left the property out.</summary>
    public static string ToText(JsonElement element, string fallback) =>
        element.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null
            ? fallback
            : element.GetRawText();

    /// <summary>
    /// Stored text back to a value the API can serialize. The element is detached from its document
    /// by <see cref="JsonSerializer"/>, so it stays valid after this method returns.
    /// </summary>
    public static JsonElement ToElement(string text) => JsonSerializer.Deserialize<JsonElement>(text);
}
