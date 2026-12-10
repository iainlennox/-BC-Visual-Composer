/// <summary>
/// The credit hold rules: how far over the limit a document takes the customer, and whether Finance released it.
/// </summary>
codeunit 50101 "Credit Hold Policy"
{
    procedure AmountOverLimit(var Customer: Record Customer; SalesHeader: Record "Sales Header"; TolerancePct: Decimal): Decimal
    var
        SalesLine: Record "Sales Line";
        OrderAmount: Decimal;
    begin
        Customer.CalcFields("Balance (LCY)");
        SalesLine.SetRange("Document Type", SalesHeader."Document Type");
        SalesLine.SetRange("Document No.", SalesHeader."No.");
        SalesLine.CalcSums("Amount Including VAT");
        OrderAmount := SalesLine."Amount Including VAT";
        exit(Customer."Balance (LCY)" + OrderAmount - Customer."Credit Limit (LCY)" * (1 + TolerancePct / 100));
    end;

    procedure HasRelease(SalesHeader: Record "Sales Header"): Boolean
    var
        HoldEntry: Record "Credit Hold Entry";
    begin
        HoldEntry.SetRange("Document Type", SalesHeader."Document Type");
        HoldEntry.SetRange("Document No.", SalesHeader."No.");
        HoldEntry.SetRange(Released, true);
        exit(not HoldEntry.IsEmpty());
    end;

    procedure LogHold(Customer: Record Customer; SalesHeader: Record "Sales Header"; OverBy: Decimal)
    var
        HoldEntry: Record "Credit Hold Entry";
    begin
        HoldEntry.Init();
        HoldEntry."Customer No." := Customer."No.";
        HoldEntry."Document Type" := SalesHeader."Document Type";
        HoldEntry."Document No." := SalesHeader."No.";
        HoldEntry."Balance (LCY)" := Customer."Balance (LCY)";
        HoldEntry."Credit Limit (LCY)" := Customer."Credit Limit (LCY)";
        HoldEntry."Order Amount (LCY)" := OverBy;
        HoldEntry.Insert(true);
    end;

    procedure Release(var HoldEntry: Record "Credit Hold Entry")
    begin
        HoldEntry.Released := true;
        HoldEntry."Released By" := CopyStr(UserId(), 1, MaxStrLen(HoldEntry."Released By"));
        HoldEntry.Modify(true);
    end;
}
