using Npgsql;

namespace SecLabX.Api;

internal sealed class DatabaseOptions
{
    public string? ConnectionString { get; set; }

    public bool IsValid()
    {
        if (ConnectionString is null) return true;
        try
        {
            var settings = new NpgsqlConnectionStringBuilder(ConnectionString);
            return !string.IsNullOrWhiteSpace(settings.Host) && !string.IsNullOrWhiteSpace(settings.Database)
                && !settings.IncludeErrorDetail && !settings.LogParameters;
        }
        catch (Exception error) when (error is ArgumentException or FormatException or OverflowException)
        {
            return false;
        }
    }
}
