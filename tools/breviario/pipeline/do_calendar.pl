#!/usr/bin/perl
# Etapa 4 — imprime, para cada data, o que o motor do Divinum Officium decidiu para Laudes e
# Vésperas: arquivo vencedor, classe, comemorações e o tempo litúrgico.
#
# Não modifica o motor: este arquivo é copiado para web/cgi-bin/horas/ (dentro de vendor/,
# que é ignorado pelo git) e roda com as mesmas bibliotecas que officium.pl usa.
#
# Uso: QUERY_STRING="version=Rubrics%201960%20-%201960" perl custodia_calendar.pl INICIO FIM
#      (datas MM-DD-AAAA). Saída: uma linha JSON por (data, hora).
use utf8;
package main;
use POSIX;
use FindBin qw($Bin);
use CGI;
use CGI::Cookie;
use File::Basename;
use Time::Local;
use JSON::PP;
use lib "$Bin/..";
use DivinumOfficium::Main qw(liturgical_color);
use DivinumOfficium::Date qw(prevnext getweek);
use DivinumOfficium::RunTimeOptions qw(check_version check_horas check_language);
use DivinumOfficium::LanguageTextTools
  qw(prayer rubric translate load_languages_data omit_regexp suppress_alleluia process_inline_alleluias alleluia_ant ensure_single_alleluia ensure_double_alleluia);

$error = '';
$debug = '';
our $Ck = 0;
our $missa = 0;
our $officium = 'officium.pl';
our $version = '';
our (@dayname, $winner, $commemoratio, $scriptura, $commune, $communetype, $rank, $laudes, $vespera, $cvespera);
our ($commemorated, $comrank, $litaniaflag, $octavam) = ('', 0, 0, '');
our (%winner, %commemoratio, %scriptura, %commune, %winner2, %commemoratio2, %commune2);
our ($rule, $communerule, $duplex);

binmode(STDOUT, ':encoding(utf-8)');
require "$Bin/../DivinumOfficium/SetupString.pl";
require "$Bin/horascommon.pl";
require "$Bin/../DivinumOfficium/dialogcommon.pl";
require "$Bin/webdia.pl";
require "$Bin/../DivinumOfficium/setup.pl";
require "$Bin/horas.pl";
require "$Bin/horasscripts.pl";
require "$Bin/specials.pl";
require "$Bin/specmatins.pl";
require "$Bin/monastic.pl";
require "$Bin/altovadum.pl";
require "$Bin/horasjs.pl";
require "$Bin/officium_html.pl";

$q = new CGI;
getini('horas');
our ($lang1, $lang2, $langfb, $expand, $votive, $column, $local, $dioecesis);
$setupsave = strictparam('setup');
loadsetup($setupsave);
set_runtime_options('general');
set_runtime_options('parameters');
$version = check_version($version) || die "versão desconhecida: $version";
$lang1 = 'Latin';
$lang2 = 'Latin';
$langfb = 'Latin';
$dioecesis ||= 'Generale';

my ($from, $to) = @ARGV;
die "uso: perl custodia_calendar.pl MM-DD-AAAA MM-DD-AAAA\n" unless $from && $to;
my $json = JSON::PP->new->canonical(1);

sub tostr { my $v = shift; defined $v ? "$v" : '' }

my $date = $from;
while (1) {
  my ($m, $d, $y) = split('-', $date);
  for my $h ('Laudes', 'Vespera') {
    our $hora = $h;
    precedence($date);
    my $headline = setheadline();
    print $json->encode({
      date => sprintf('%04d-%02d-%02d', $y, $m, $d),
      hour => $h,
      week => getweek($d, $m, $y, 0, 0),
      winner => tostr($winner),
      rank => tostr($rank),
      rankline => tostr($winner{Rank}),
      headline => tostr($headline),
      color => liturgical_color($headline =~ s/\s*~.*//r),
      commemoratio => tostr($commemoratio),
      commemoentries => [map { tostr($_) } @commemoentries],
      dayname => [map { tostr($_) } @dayname[0 .. 2]],
      vespera => tostr($vespera),
      cvespera => tostr($cvespera),
    }) . "\n";
  }
  last if $date eq $to;
  $date = prevnext($date, 1);
}
