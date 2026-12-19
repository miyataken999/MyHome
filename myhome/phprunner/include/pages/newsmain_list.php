<?php
			$optionsArray = array(
	'list' => array(
		'inlineAdd' => false,
		'detailsAdd' => false,
		'inlineEdit' => false,
		'spreadsheetMode' => false,
		'addToBottom' => false,
		'delete' => false,
		'updateSelected' => false,
		'addInPopup' => null,
		'editInPopup' => null,
		'viewInPopup' => null,
		'clickSort' => false,
		'sortDropdown' => false,
		'showHideFields' => false,
		'reorderFields' => false,
		'hideNumberOfRecords' => false 
	),
	'listSearch' => array(
		'alwaysOnPanelFields' => array( 
			 
		),
		'searchPanel' => true,
		'fixedSearchPanel' => false,
		'simpleSearchOptions' => false,
		'searchSaving' => false 
	),
	'totals' => array(
		'id' => array(
			'totalsType' => '' 
		),
		'Title' => array(
			'totalsType' => '' 
		),
		'Posted' => array(
			'totalsType' => '' 
		),
		'Category' => array(
			'totalsType' => '' 
		),
		'Subcategory' => array(
			'totalsType' => '' 
		),
		'SmallDescription' => array(
			'totalsType' => '' 
		),
		'FullDescription' => array(
			'totalsType' => '' 
		),
		'news_image' => array(
			'totalsType' => '' 
		) 
	),
	'fields' => array(
		'gridFields' => array( 
			'news_image',
			'Title',
			'Category',
			'Posted' 
		),
		'searchRequiredFields' => array( 
			 
		),
		'searchPanelFields' => array( 
			'news_image' 
		),
		'filterFields' => array( 
			 
		),
		'inlineAddFields' => array( 
			 
		),
		'inlineEditFields' => array( 
			 
		),
		'fieldItems' => array(
			'Title' => array( 
				'simple_grid_field3' 
			),
			'Posted' => array( 
				'simple_grid_field4' 
			),
			'Category' => array( 
				'header_category' 
			),
			'news_image' => array( 
				'grid_field' 
			) 
		),
		'hideEmptyFields' => array( 
			 
		),
		'fieldFilterFields' => array( 
			 
		) 
	),
	'pageLinks' => array(
		'edit' => false,
		'add' => false,
		'view' => false,
		'print' => false 
	),
	'layoutHelper' => array(
		'formItems' => array(
			'formItems' => array(
				'supertop' => array( 
					'simple_search',
					'menu',
					'username_button',
					'list_options',
					'loginform_login' 
				),
				'left' => array( 
					'search_panel' 
				),
				'top' => array( 
					 
				),
				'above-grid' => array( 
					'logo',
					'mobile_toogle',
					'breadcrumb',
					'category_menu' 
				),
				'below-grid' => array( 
					'pagination' 
				),
				'grid' => array( 
					'simple_grid_field3',
					'header_category',
					'simple_grid_field4',
					'grid_field' 
				) 
			),
			'formXtTags' => array(
				'top' => array( 
					 
				),
				'below-grid' => array( 
					'pagination' 
				) 
			),
			'itemForms' => array(
				'simple_search' => 'supertop',
				'menu' => 'supertop',
				'username_button' => 'supertop',
				'list_options' => 'supertop',
				'loginform_login' => 'supertop',
				'search_panel' => 'left',
				'logo' => 'above-grid',
				'mobile_toogle' => 'above-grid',
				'breadcrumb' => 'above-grid',
				'category_menu' => 'above-grid',
				'pagination' => 'below-grid',
				'simple_grid_field3' => 'grid',
				'header_category' => 'grid',
				'simple_grid_field4' => 'grid',
				'grid_field' => 'grid' 
			),
			'itemLocations' => array(
				'simple_grid_field3' => array(
					'location' => 'grid',
					'cellId' => 'cell_field' 
				),
				'header_category' => array(
					'location' => 'grid',
					'cellId' => 'cell_field' 
				),
				'simple_grid_field4' => array(
					'location' => 'grid',
					'cellId' => 'cell_field' 
				),
				'grid_field' => array(
					'location' => 'grid',
					'cellId' => 'cell_field7' 
				) 
			),
			'itemVisiblity' => array(
				'menu' => 3,
				'simple_search' => 3,
				'loginform_login' => 3,
				'username_button' => 3,
				'search_panel' => 5,
				'list_options' => 3 
			) 
		),
		'itemsByType' => array(
			'breadcrumb' => array( 
				'breadcrumb' 
			),
			'logo' => array( 
				'logo' 
			),
			'menu' => array( 
				'menu' 
			),
			'simple_search' => array( 
				'simple_search' 
			),
			'pagination' => array( 
				'pagination' 
			),
			'loginform_login' => array( 
				'loginform_login' 
			),
			'username_button' => array( 
				'username_button' 
			),
			'logout_link' => array( 
				'logout_link' 
			),
			'-' => array( 
				'-',
				'-2' 
			),
			'grid_field' => array( 
				'simple_grid_field3',
				'simple_grid_field4',
				'header_category',
				'grid_field' 
			),
			'userinfo_link' => array( 
				'userinfo_link' 
			),
			'snippet' => array( 
				'category_menu',
				'mobile_toogle' 
			),
			'search_panel' => array( 
				'search_panel' 
			),
			'search_panel_field' => array( 
				'search_panel_field' 
			),
			'list_options' => array( 
				'list_options' 
			),
			'show_search_panel' => array( 
				'show_search_panel' 
			),
			'hide_search_panel' => array( 
				'hide_search_panel' 
			) 
		),
		'cellMaps' => array(
			'grid' => array(
				'cells' => array(
					'cell_field6' => array(
						'cols' => array( 
							0 
						),
						'rows' => array( 
							0 
						),
						'tags' => array( 
							 
						),
						'items' => array( 
							 
						),
						'fixedAtServer' => false,
						'fixedAtClient' => false 
					),
					'cell_top' => array(
						'cols' => array( 
							1 
						),
						'rows' => array( 
							0 
						),
						'tags' => array( 
							 
						),
						'items' => array( 
							 
						),
						'fixedAtServer' => false,
						'fixedAtClient' => false 
					),
					'cell_field7' => array(
						'cols' => array( 
							0 
						),
						'rows' => array( 
							1 
						),
						'tags' => array( 
							'news_image_fieldcolumn' 
						),
						'items' => array( 
							'grid_field' 
						),
						'fixedAtServer' => false,
						'fixedAtClient' => false 
					),
					'cell_field' => array(
						'cols' => array( 
							1 
						),
						'rows' => array( 
							1 
						),
						'tags' => array( 
							'Title_fieldcolumn',
							'Category_fieldcolumn',
							'Posted_fieldcolumn' 
						),
						'items' => array( 
							'simple_grid_field3',
							'header_category',
							'simple_grid_field4' 
						),
						'fixedAtServer' => false,
						'fixedAtClient' => false 
					),
					'cell_field13' => array(
						'cols' => array( 
							0 
						),
						'rows' => array( 
							2 
						),
						'tags' => array( 
							 
						),
						'items' => array( 
							 
						),
						'fixedAtServer' => false,
						'fixedAtClient' => false 
					),
					'cell_dpreview' => array(
						'cols' => array( 
							1 
						),
						'rows' => array( 
							2 
						),
						'tags' => array( 
							 
						),
						'items' => array( 
							 
						),
						'fixedAtServer' => false,
						'fixedAtClient' => false 
					) 
				),
				'width' => 2,
				'height' => 3 
			) 
		) 
	),
	'loginForm' => array(
		'loginForm' => 0 
	),
	'page' => array(
		'verticalBar' => false,
		'labeledButtons' => array(
			'update_records' => array(
				 
			),
			'print_pages' => array(
				 
			),
			'register_activate_message' => array(
				 
			),
			'details_found' => array(
				 
			) 
		),
		'gridType' => 1,
		'recsPerRow' => 1,
		'hasCustomButtons' => false,
		'customButtons' => array( 
			 
		),
		'codeSnippets' => array( 
			378840,
			378837 
		),
		'clickHandlerSnippets' => array( 
			 
		),
		'hasNotifications' => false,
		'menus' => array( 
			array(
				'id' => 'main',
				'horizontal' => true 
			) 
		),
		'calcTotalsFor' => 1,
		'hasCharts' => false 
	),
	'misc' => array(
		'type' => 'list',
		'breadcrumb' => true 
	),
	'events' => array(
		'maps' => array( 
			 
		),
		'mapsData' => array(
			 
		),
		'buttons' => array( 
			 
		) 
	),
	'dataGrid' => array(
		'groupFields' => array( 
			 
		) 
	) 
);
			$pageArray = array(
	'id' => 'list',
	'type' => 'list',
	'layoutId' => 'topbar',
	'disabled' => 0,
	'default' => 0,
	'forms' => array(
		'supertop' => array(
			'modelId' => 'topbar-menu',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						),
						array(
							'cell' => 'c2' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'simple_search',
						'menu' 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				),
				'c2' => array(
					'model' => 'c2',
					'items' => array( 
						'username_button',
						'list_options',
						'loginform_login' 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'left' => array(
			'modelId' => 'list-vbar',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'search_panel' 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'top' => array(
			'modelId' => 'list-top',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'above-grid' => array(
			'modelId' => 'list-above-grid',
			'grid' => array( 
				array(
					'section' => '',
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					) 
				),
				array(
					'section' => '',
					'cells' => array( 
						array(
							'cell' => 'c2' 
						) 
					) 
				),
				array(
					'section' => '',
					'cells' => array( 
						array(
							'cell' => 'c' 
						) 
					) 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'logo',
						'mobile_toogle' 
					) 
				),
				'c' => array(
					'model' => 'c1',
					'items' => array( 
						'breadcrumb' 
					) 
				),
				'c2' => array(
					'model' => 'c1',
					'items' => array( 
						'category_menu' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'below-grid' => array(
			'modelId' => 'list-below-grid',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'pagination' 
					),
					'_t' => 'Map',
					'_i' => array(
						 
					),
					'_s' => 0 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'grid' => array(
			'modelId' => 'vertical-grid',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'cell_field6' 
						),
						array(
							'cell' => 'cell_top' 
						) 
					),
					'section' => 'head' 
				),
				array(
					'cells' => array( 
						array(
							'cell' => 'cell_field7',
							'rowspan' => 1 
						),
						array(
							'cell' => 'cell_field',
							'rowspan' => 1 
						) 
					),
					'section' => 'body' 
				),
				array(
					'cells' => array( 
						array(
							'cell' => 'cell_field13' 
						),
						array(
							'cell' => 'cell_dpreview' 
						) 
					),
					'section' => 'foot' 
				) 
			),
			'cells' => array(
				'cell_top' => array(
					'model' => 'cell_top',
					'items' => array( 
						 
					),
					'customCSS' => '/* Put  your custom CSS code here */

:host {
  display:none;
}
' 
				),
				'cell_dpreview' => array(
					'model' => 'cell_dpreview',
					'items' => array( 
						 
					),
					'customCSS' => '/* Put  your custom CSS code here */

:host {
  display:none;
}
' 
				),
				'cell_field' => array(
					'model' => 'cell_field',
					'items' => array( 
						'simple_grid_field3',
						'header_category',
						'simple_grid_field4' 
					),
					'field' => 'Title',
					'columnName' => 'field' 
				),
				'cell_field6' => array(
					'model' => 'cell_top',
					'items' => array( 
						 
					) 
				),
				'cell_field7' => array(
					'model' => 'cell_field',
					'items' => array( 
						'grid_field' 
					),
					'field' => 'news_image',
					'columnName' => 'field' 
				),
				'cell_field13' => array(
					'model' => 'cell_dpreview',
					'items' => array( 
						 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		) 
	),
	'items' => array(
		'breadcrumb' => array(
			'type' => 'breadcrumb' 
		),
		'logo' => array(
			'type' => 'logo' 
		),
		'menu' => array(
			'type' => 'menu' 
		),
		'simple_search' => array(
			'type' => 'simple_search' 
		),
		'pagination' => array(
			'type' => 'pagination' 
		),
		'loginform_login' => array(
			'type' => 'loginform_login',
			'popup' => false 
		),
		'username_button' => array(
			'type' => 'username_button',
			'items' => array( 
				'userinfo_link',
				'logout_link' 
			) 
		),
		'logout_link' => array(
			'type' => 'logout_link' 
		),
		'-' => array(
			'type' => '-' 
		),
		'-2' => array(
			'type' => '-' 
		),
		'simple_grid_field3' => array(
			'field' => 'Title',
			'type' => 'grid_field',
			'inlineAdd' => false,
			'inlineEdit' => false 
		),
		'simple_grid_field4' => array(
			'field' => 'Posted',
			'type' => 'grid_field',
			'inlineAdd' => false,
			'inlineEdit' => false,
			'italic' => true 
		),
		'header_category' => array(
			'field' => 'Category',
			'type' => 'grid_field',
			'inlineAdd' => false,
			'inlineEdit' => false,
			'bold' => true,
			'group_by' => false 
		),
		'userinfo_link' => array(
			'type' => 'userinfo_link' 
		),
		'category_menu' => array(
			'eventId' => 'category_menu',
			'label' => array(
				'text' => 'category_menu',
				'type' => 0 
			),
			'type' => 'snippet',
			'eventGid' => 378840 
		),
		'grid_field' => array(
			'field' => 'news_image',
			'type' => 'grid_field',
			'inlineAdd' => false,
			'inlineEdit' => false 
		),
		'search_panel' => array(
			'type' => 'search_panel',
			'items' => array( 
				'search_panel_field' 
			) 
		),
		'search_panel_field' => array(
			'field' => 'news_image',
			'type' => 'search_panel_field',
			'required' => false,
			'alwaysOnPanel' => false 
		),
		'mobile_toogle' => array(
			'eventId' => 'newsmain_mobile_toogle',
			'label' => array(
				'text' => 'newsmain_mobile_toogle',
				'type' => 0 
			),
			'type' => 'snippet',
			'eventGid' => 378837 
		),
		'list_options' => array(
			'type' => 'list_options',
			'items' => array( 
				'show_search_panel',
				'hide_search_panel' 
			) 
		),
		'show_search_panel' => array(
			'type' => 'show_search_panel' 
		),
		'hide_search_panel' => array(
			'type' => 'hide_search_panel' 
		) 
	),
	'spreadsheetGrid' => false,
	'version' => 11,
	'pageWidth' => 'standard',
	'menuWidth' => 'compact',
	'pageAlign' => 'center',
	'imageItem' => array(
		'type' => 'page_image' 
	),
	'imageBgColor' => '#f2f2f2',
	'controlsBgColor' => 'white',
	'imagePosition' => 'right',
	'listTotals' => 1,
	'title' => array(
		 
	) 
);
		?>