using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using SecLabX.Api.Accounts;
using Xunit;

namespace SecLabX.Tests;

public sealed class DatabaseOptionsTests
{
    [Theory]
    [InlineData("Database:ConnectionString", "")]
    [InlineData("Database:ConnectionString", "invalid-value")]
    [InlineData("Database:ConnectionString", "Host=localhost;Database=test;Log Parameters=true")]
    [InlineData("Database:ConnectionString", "Host=localhost;Database=test;Include Error Detail=true")]
    [InlineData("Identity:InvitationDays", "0")]
    [InlineData("Identity:InvitationDays", "366")]
    [InlineData("Identity:SessionHours", "0")]
    [InlineData("Identity:SessionHours", "721")]
    public async Task InvalidConfigurationReportsOnlyTheFieldAndReason(string key, string value)
    {
        var builder = Host.CreateEmptyApplicationBuilder(new HostApplicationBuilderSettings());
        builder.Configuration[key] = value;
        builder.Services.AddAccounts(builder.Configuration);
        using var host = builder.Build();
        var error = await Assert.ThrowsAsync<OptionsValidationException>(
            () => host.StartAsync(TestContext.Current.CancellationToken));
        Assert.StartsWith(key, error.Message);
        if (key.StartsWith("Database:") && value.Length > 0) Assert.DoesNotContain(value, error.Message);
    }
}
