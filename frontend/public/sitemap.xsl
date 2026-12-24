<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="2.0"
                xmlns:html="http://www.w3.org/TR/REC-html40"
                xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9"
                xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
                xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html xmlns="http://www.w3.org/1999/xhtml" lang="en">
      <head>
        <title>XML Sitemap - Zora Rwanda</title>
        <meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <style type="text/css">
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            font-size: 13px;
            color: #1e293b;
            background: #f8fafc;
            margin: 0;
            padding: 24px 16px 48px;
          }
          .wrap {
            max-width: 1080px;
            margin: 0 auto;
          }
          .header {
            background: #0f172a;
            color: #ffffff;
            padding: 22px 26px;
            border-radius: 14px;
            margin-bottom: 18px;
            box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);
          }
          .header h1 {
            margin: 0 0 6px;
            font-size: 20px;
            font-weight: 700;
          }
          .header p {
            margin: 0;
            color: #cbd5e1;
            font-size: 13px;
            line-height: 1.5;
          }
          .card {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 14px;
            overflow: hidden;
            box-shadow: 0 6px 20px rgba(15, 23, 42, 0.05);
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          th {
            text-align: left;
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #64748b;
            background: #f1f5f9;
            padding: 11px 14px;
            border-bottom: 1px solid #e2e8f0;
          }
          td {
            padding: 10px 14px;
            border-bottom: 1px solid #f1f5f9;
            vertical-align: middle;
          }
          tr:hover td {
            background: #f8fafc;
          }
          a {
            color: #2563eb;
            text-decoration: none;
            word-break: break-all;
          }
          a:hover {
            text-decoration: underline;
          }
          .title-sub {
            display: block;
            font-size: 11.5px;
            color: #64748b;
            margin-top: 2px;
          }
          .pill {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 600;
            background: #eff6ff;
            color: #1d4ed8;
          }
        </style>
      </head>
      <body>
        <div class="wrap">
          <div class="header">
            <h1>Zora Rwanda — XML Sitemap</h1>
            <p>
              This sitemap contains <strong><xsl:value-of select="count(sitemap:urlset/sitemap:url)"/></strong> active URLs
              indexed for search engines (Google, Bing).
            </p>
          </div>
          <div class="card">
            <table>
              <thead>
                <tr>
                  <th style="width: 48px;">No</th>
                  <th>URL</th>
                  <th style="width: 90px;">Priority</th>
                  <th style="width: 110px;">Frequency</th>
                  <th style="width: 120px;">Last Modified</th>
                </tr>
              </thead>
              <tbody>
                <xsl:for-each select="sitemap:urlset/sitemap:url">
                  <tr>
                    <td><xsl:value-of select="position()"/></td>
                    <td>
                      <xsl:variable name="locURL"><xsl:value-of select="sitemap:loc"/></xsl:variable>
                      <a href="{$locURL}"><xsl:value-of select="sitemap:loc"/></a>
                      <xsl:if test="image:image/image:title">
                        <span class="title-sub"><xsl:value-of select="image:image/image:title"/></span>
                      </xsl:if>
                    </td>
                    <td><span class="pill"><xsl:value-of select="sitemap:priority"/></span></td>
                    <td><xsl:value-of select="sitemap:changefreq"/></td>
                    <td><xsl:value-of select="sitemap:lastmod"/></td>
                  </tr>
                </xsl:for-each>
              </tbody>
            </table>
          </div>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
