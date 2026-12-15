using System.Buffers;
using System.Text;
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

    /// <summary>
    /// The same JSON written the same way, keys sorted, so two payloads can be compared for "do
    /// these say the same thing" rather than "were these typed the same way".
    ///
    /// Order has to be taken out, not just whitespace: the one write allowed on a built-in entry
    /// is its description, and the caller has to send the joints back untouched to prove it is
    /// not changing them. Asking it to send them back in the same ORDER as well would make that
    /// write unusable by anything that round-trips through a dictionary.
    /// </summary>
    public static string Canonical(string text)
    {
        using var document = JsonDocument.Parse(text);
        var buffer = new ArrayBufferWriter<byte>();
        using (var writer = new Utf8JsonWriter(buffer)) Write(document.RootElement, writer);
        return Encoding.UTF8.GetString(buffer.WrittenSpan);
    }

    private static void Write(JsonElement element, Utf8JsonWriter writer)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.Object:
                writer.WriteStartObject();
                foreach (var property in element.EnumerateObject().OrderBy(p => p.Name, StringComparer.Ordinal))
                {
                    writer.WritePropertyName(property.Name);
                    Write(property.Value, writer);
                }
                writer.WriteEndObject();
                break;

            // Arrays keep their order: in a move's steps it is the whole meaning.
            case JsonValueKind.Array:
                writer.WriteStartArray();
                foreach (var item in element.EnumerateArray()) Write(item, writer);
                writer.WriteEndArray();
                break;

            default:
                element.WriteTo(writer);
                break;
        }
    }
}
