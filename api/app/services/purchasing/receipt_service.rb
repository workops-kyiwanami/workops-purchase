module Purchasing
  # 入荷（分納・一括入荷）と逆記録。全明細が入荷しきったら発注を完了にする。
  class ReceiptService
    def initialize(user)
      @user = user
    end

    # @param quantities [Hash{Integer => Integer}] 明細ID => 今回の入荷数
    def record(order, quantities, received_on:)
      raise Error, "発注済の発注だけに入荷を登録できます。" unless order.ordered?

      entries = quantities.select { |_line_id, quantity| quantity.to_i.positive? }
      raise Error, "入荷数を入力してください。" if entries.empty?

      ApplicationRecord.transaction do
        entries.each do |line_id, quantity|
          line = order.lines.find { |l| l.id == line_id.to_i } or raise NotFound, "明細が見つかりません。"
          raise Error, "#{line.item_name} の入荷数が残りの数量を超えています。" if quantity.to_i > line.remaining_quantity

          line.receipts.create!(company_id: order.company_id, quantity: quantity.to_i, received_on: received_on,
                                operator: @user, created_at: Time.current)
        end
        complete_if_received(order)
      end
      notify_statuses(order)
      order
    end

    def receive_all(order, received_on:)
      record(order, order.lines.to_h { |line| [ line.id, line.remaining_quantity ] }, received_on: received_on)
    end

    # 逆記録は購買管理者だけ。誤記録や返品を、数量を負にした入荷で打ち消す。
    def reverse(receipt, reason:)
      raise Forbidden unless @user.purchase_manager?
      raise Error, "理由を入力してください。" if reason.blank?
      raise Error, "入荷の取り消しは取り消せません。" if receipt.reversal?
      raise Error, "この入荷はすでに取り消しています。" if receipt.reversed?
      raise Error, "検収した入荷は取り消せません。" if receipt.inspected?

      order = receipt.purchase_order_line.purchase_order
      ApplicationRecord.transaction do
        receipt.purchase_order_line.receipts.create!(
          company_id: receipt.company_id, quantity: -receipt.quantity, received_on: Date.current,
          reversal_of: receipt, reason: reason, operator: @user, created_at: Time.current
        )
        reopen_if_short(order)
      end
      notify_statuses(order)
      receipt.reload
    end

    private

    def complete_if_received(order)
      order.lines.reload
      return unless order.lines.all? { |line| line.remaining_quantity.zero? }

      order.update!(status: PurchaseOrder::COMPLETED, completed_at: Time.current)
    end

    def reopen_if_short(order)
      order.lines.reload
      return unless order.status == PurchaseOrder::COMPLETED && order.lines.any? { |line| line.remaining_quantity.positive? }

      order.update!(status: PurchaseOrder::ORDERED, completed_at: nil)
    end

    def notify_statuses(order)
      order.lines.map(&:arrangement_request_id).uniq.each { |id| NotifyPurchaseStatusJob.perform_later(id) }
    end
  end
end
