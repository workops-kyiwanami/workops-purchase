# 発注書の PDF と見積書のファイル。GraphQL ではなくファイルとして受け渡す。
class PurchaseOrderDocumentsController < ApplicationController
  def pdf
    order = find_order
    send_data PurchaseOrderPdf.new(order).render, filename: "purchase-order-#{order.id}.pdf",
                                                  type: "application/pdf", disposition: "attachment"
  end

  def show_quote_file
    file = find_order.quote_file
    raise Purchasing::NotFound, "見積書がありません。" unless file.attached?

    send_data file.download, filename: file.filename.to_s, type: file.content_type, disposition: "attachment"
  end

  def attach_quote_file
    order = find_order
    raise Purchasing::Error, "完了・取消した発注の見積書は変えられません。" unless order.draft? || order.ordered?

    upload = params.require(:file)
    order.quote_file.attach(io: upload.tempfile, filename: upload.original_filename, content_type: upload.content_type)
    head :no_content
  end
end
