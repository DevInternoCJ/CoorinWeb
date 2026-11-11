namespace Loki.Global;

/// <summary>
/// Reproduces the Legacy expediente suffix from the active SQL connection's DataSource.
/// </summary>
public static class ServerLetterResolver
{
    public static string FromDataSource(string? dataSource)
    {
        var server = dataSource ?? string.Empty;

        if (server.EndsWith("123", StringComparison.OrdinalIgnoreCase) ||
            server.EndsWith("124", StringComparison.OrdinalIgnoreCase))
            return "A";

        if (server.EndsWith("126", StringComparison.OrdinalIgnoreCase) ||
            server.EndsWith("127", StringComparison.OrdinalIgnoreCase))
            return "E";

        return "P";
    }
}
