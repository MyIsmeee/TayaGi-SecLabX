using System.Text.Json;
using SecLabX.Api.Accounts;
using Xunit;

namespace SecLabX.Tests;

public sealed class ContractTests
{
    [Fact]
    public void SessionEndpointsDeclareCookieAuthenticationInOpenApi31()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "openapi.json");
        using var document = JsonDocument.Parse(File.ReadAllBytes(path));
        var root = document.RootElement;
        Assert.StartsWith("3.1.", root.GetProperty("openapi").GetString());
        Assert.False(root.TryGetProperty("servers", out _));
        var cookie = root.GetProperty("components").GetProperty("securitySchemes").GetProperty("SiteSession");
        Assert.Equal("apiKey", cookie.GetProperty("type").GetString());
        Assert.Equal("cookie", cookie.GetProperty("in").GetString());
        Assert.Equal(AccountModule.CookieName, cookie.GetProperty("name").GetString());

        foreach (var endpoint in new[] { "/api/account/session", "/api/admin/session" })
        {
            var operation = root.GetProperty("paths").GetProperty(endpoint).GetProperty("get");
            var requirement = Assert.Single(operation.GetProperty("security").EnumerateArray());
            Assert.Empty(requirement.GetProperty("SiteSession").EnumerateArray());
            var responses = operation.GetProperty("responses");
            Assert.True(responses.TryGetProperty("200", out _));
            Assert.True(responses.TryGetProperty("401", out _));
            Assert.True(responses.TryGetProperty("403", out _));
        }
    }
}
