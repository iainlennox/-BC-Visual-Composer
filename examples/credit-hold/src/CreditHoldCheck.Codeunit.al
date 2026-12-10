/// <summary>
/// Stops a sales order or invoice from posting when the customer would go over their credit limit.
/// </summary>
codeunit 50100 "Credit Hold Check"
{
    var
        OverLimitErr: Label 'Customer %1 would be %2 over their credit limit. Ask Finance to release the credit hold before posting.', Comment = '%1 = customer no., %2 = amount over';

    [EventSubscriber(ObjectType::Codeunit, Codeunit::"Sales-Post", 'OnBeforePostSalesDoc', '', false, false)]
    local procedure CheckBeforePosting(var SalesHeader: Record "Sales Header"; CommitIsSuppressed: Boolean; PreviewMode: Boolean; var HideProgressWindow: Boolean; var IsHandled: Boolean; var CalledBy: Integer)
    var
        Setup: Record "Credit Hold Setup";
        Customer: Record Customer;
        Policy: Codeunit "Credit Hold Policy";
        OverBy: Decimal;
    begin
        if PreviewMode then
            exit;
        if not Setup.Get() then
            exit;
        if not Setup.Enabled then
            exit;
        if not (SalesHeader."Document Type" in [SalesHeader."Document Type"::Order, SalesHeader."Document Type"::Invoice]) then
            exit;
        Customer.Get(SalesHeader."Bill-to Customer No.");
        if Customer."Credit Limit (LCY)" = 0 then
            exit;

        OverBy := Policy.AmountOverLimit(Customer, SalesHeader, Setup."Tolerance %");
        if OverBy <= 0 then
            exit;
        if Policy.HasRelease(SalesHeader) then
            exit;

        Policy.LogHold(Customer, SalesHeader, OverBy);
        Commit();
        Error(OverLimitErr, Customer."No.", OverBy);
    end;
}
