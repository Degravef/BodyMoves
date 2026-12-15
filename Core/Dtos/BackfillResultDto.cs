namespace Core.Dtos;

/// <summary>
/// What <c>POST /api/positions/reembed</c> answers: how many positions were given an embedding.
/// 0 means there was nothing left to do, which is what every run after the first should say.
/// </summary>
public record BackfillResultDto(int Embedded);
