using System.ComponentModel.DataAnnotations;
using System.Data;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScrollsTracker.Api.Config;
using ScrollsTracker.Infra.Repository.Context;

namespace ScrollsTracker.Api.Controllers;

[ApiController]
[Route("api/admin/contas")]
[Authorize(Policy = ContaConfig.PodeGerenciarContas)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class AdministracaoContasController(
    AppDbContext db,
    UserManager<IdentityUser> usuarios,
    RoleManager<IdentityRole> papeis,
    ILogger<AdministracaoContasController> logger) : ControllerBase
{
    private const int TamanhoPagina = 20;
    private string UsuarioId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [HttpGet]
    public async Task<ActionResult<PaginaContas>> ListarAsync(CancellationToken cancellationToken,
        [FromQuery, StringLength(256)] string? email = null,
        [FromQuery, Range(1, int.MaxValue)] int pagina = 1)
    {
        var contas = db.Users.AsNoTracking();
        var termo = usuarios.NormalizeEmail(email?.Trim());
        if (!string.IsNullOrEmpty(termo))
            contas = contas.Where(conta => conta.NormalizedEmail != null && conta.NormalizedEmail.Contains(termo));

        var total = await contas.CountAsync(cancellationToken);
        var paginas = Math.Max(1, (total + TamanhoPagina - 1) / TamanhoPagina);
        pagina = Math.Min(pagina, paginas);
        var atual = UsuarioId;
        var papel = papeis.NormalizeKey(ContaConfig.Administrador);
        var itens = await contas.OrderBy(conta => conta.NormalizedEmail).ThenBy(conta => conta.Id)
            .Skip((pagina - 1) * TamanhoPagina).Take(TamanhoPagina)
            .Select(conta => new ContaResumo(conta.Id, conta.Email ?? conta.UserName ?? "",
                db.UserRoles.Any(vinculo => vinculo.UserId == conta.Id &&
                    db.Roles.Any(role => role.Id == vinculo.RoleId && role.NormalizedName == papel)),
                conta.Id == atual))
            .ToListAsync(cancellationToken);

        return Ok(new PaginaContas(itens, pagina, paginas, total));
    }

    [HttpPut("{id}/administrador")]
    public Task<IActionResult> AlterarPapelAsync(string id, PapelConta pedido, CancellationToken cancellationToken) =>
        AlterarAsync(id, pedido.Administrador!.Value, cancellationToken);

    [HttpDelete("{id}")]
    public Task<IActionResult> ExcluirAsync(string id, CancellationToken cancellationToken) =>
        AlterarAsync(id, null, cancellationToken);

    private async Task<IActionResult> AlterarAsync(string id, bool? administrador, CancellationToken cancellationToken)
    {
        var autorId = UsuarioId;
        if (id == autorId)
            return Conflict(new { mensagem = "Use outra conta administradora para alterar sua própria conta." });

        await using var transacao = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        var autor = await usuarios.FindByIdAsync(autorId);
        if (autor == null || !await usuarios.IsInRoleAsync(autor, ContaConfig.Administrador))
            return Forbid();

        var conta = await usuarios.FindByIdAsync(id);
        if (conta == null)
            return NotFound(new { mensagem = "A conta não foi encontrada." });
        if (conta.Id == autorId)
            return Conflict(new { mensagem = "Use outra conta administradora para alterar sua própria conta." });

        IdentityResult resultado;
        if (administrador is bool novoPapel)
        {
            var papelAtual = await usuarios.IsInRoleAsync(conta, ContaConfig.Administrador);
            if (papelAtual == novoPapel)
                return NoContent();

            resultado = novoPapel
                ? await usuarios.AddToRoleAsync(conta, ContaConfig.Administrador)
                : await usuarios.RemoveFromRoleAsync(conta, ContaConfig.Administrador);
            if (resultado.Succeeded)
                resultado = await usuarios.UpdateSecurityStampAsync(conta);
        }
        else
        {
            resultado = await usuarios.DeleteAsync(conta);
        }

        if (!resultado.Succeeded)
            return Conflict(new { mensagem = "A conta mudou durante a operação. Atualize a lista e tente novamente." });

        await transacao.CommitAsync(cancellationToken);
        var acao = administrador switch { true => "promover", false => "remover papel", null => "excluir" };
        logger.LogInformation("Administração de contas: {Acao} concluída para {ContaId} por {AdministradorId}.", acao, conta.Id, autorId);
        return NoContent();
    }

    public sealed record PapelConta([Required] bool? Administrador);
    public sealed record ContaResumo(string Id, string Email, bool Administrador, bool PropriaConta);
    public sealed record PaginaContas(IReadOnlyList<ContaResumo> Contas, int Pagina, int Paginas, int Total);
}
