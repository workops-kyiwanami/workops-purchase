require "prawn/table"

# 発注書の PDF。購買担当がダウンロードして仕入先に送る。
class PurchaseOrderPdf
  # Debian の fonts-ipaexfont-gothic が入れる IPAex ゴシック。
  FONT_PATH = "/usr/share/fonts/opentype/ipaexfont-gothic/ipaexg.ttf"
  TAX_LABELS = { "standard" => "10%", "reduced" => "8%（軽減）", "exempt" => "非課税" }.freeze

  def initialize(order)
    @order = order
  end

  def render
    pdf = Prawn::Document.new(page_size: "A4", margin: 40)
    pdf.font_families.update("IPAexGothic" => { normal: FONT_PATH })
    pdf.font("IPAexGothic")
    header(pdf)
    lines(pdf)
    totals(pdf)
    pdf.render
  end

  private

  def header(pdf)
    pdf.text "発注書", size: 20, align: :center
    pdf.move_down 16
    pdf.text "#{@order.supplier.name} 御中", size: 13
    pdf.text "登録番号 #{@order.supplier.registration_number}", size: 9 if @order.supplier.registration_number.present?
    pdf.move_down 8
    pdf.text "発注番号 #{@order.id}（第#{@order.version}版）", size: 10
    pdf.text "発注日 #{(@order.ordered_at || Time.current).to_date.strftime('%Y年%-m月%-d日')}", size: 10
    pdf.move_down 12
  end

  def lines(pdf)
    rows = [ %w[品目 数量 単価 税率 金額] ]
    @order.lines.each do |line|
      rows << [ line.item_name, line.quantity.to_s, yen(line.unit_price), TAX_LABELS.fetch(line.tax_category), yen(line.amount) ]
    end
    pdf.table(rows, header: true, width: pdf.bounds.width, cell_style: { size: 10 }) do |table|
      table.row(0).background_color = "EEEEEE"
      table.columns(1..4).align = :right
    end
  end

  def totals(pdf)
    pdf.move_down 12
    @order.tax_summary.each do |row|
      pdf.text "#{TAX_LABELS.fetch(row[:tax_category])} 対象 #{yen(row[:subtotal])}　消費税 #{yen(row[:tax])}", align: :right, size: 10
    end
    pdf.text "合計 #{yen(@order.total)}", align: :right, size: 13
  end

  def yen(amount) = "#{amount.to_fs(:delimited)}円"
end
